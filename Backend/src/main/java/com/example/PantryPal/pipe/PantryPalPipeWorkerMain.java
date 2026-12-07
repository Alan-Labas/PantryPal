package com.example.PantryPal.pipe;

import com.example.PantryPal.pipe.PipeContracts.*;
import tools.jackson.databind.json.JsonMapper;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Ločen strežniški proces (samostojen JVM proces z lastnim OS PID) za Nalogo 7 – Poimenovane cevi (Named Pipes).
 *
 * Na Unix/macOS sistemih uporablja prave POSIX FIFO poimenovane cevi (ustvarjene z `mkfifo`):
 *   - zahteve:  <mapa>/pantrypal_req.pipe
 *   - odgovori: <mapa>/pantrypal_res.pipe
 *
 * Strežniški proces bere domenske zahteve za analizo domače zaloge, izračuna indeks tveganja
 * zavržene hrane, prioritetni načrt porabe, analizo po kategorijah in pametni nakupovalni seznam
 * ter rezultat vrne nazaj po poimenovani cevi za odgovore.
 */
public class PantryPalPipeWorkerMain {
    public static final String IME_CEVI_ZAHTEVA = "pantrypal_req.pipe";
    public static final String IME_CEVI_ODGOVOR = "pantrypal_res.pipe";
    public static final String IME_PID_DATOTEKE = "pantrypal_pipe_server.pid";

    private static final Map<String, Double> OKVIRNA_CENA_PO_KATEGORIJI = Map.ofEntries(
            Map.entry("Mlečni izdelek", 2.10),
            Map.entry("Jajca", 3.40),
            Map.entry("Žita", 1.90),
            Map.entry("Sadje", 2.30),
            Map.entry("Zelenjava", 1.85),
            Map.entry("Stročnice", 2.20),
            Map.entry("Olja", 6.50),
            Map.entry("Ribe", 3.20),
            Map.entry("Meso", 5.80)
    );

    private static final List<String> OSNOVNE_KATEGORIJE = List.of(
            "Mlečni izdelek", "Jajca", "Sadje", "Zelenjava", "Žita", "Stročnice", "Olja"
    );

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    public static void main(String[] args) throws Exception {
        Path mapa = args.length > 0 && !args[0].isBlank()
                ? Path.of(args[0])
                : Path.of(System.getProperty("java.io.tmpdir"), "pantrypal-pipes");
        Files.createDirectories(mapa);

        Path cevZahteva = mapa.resolve(IME_CEVI_ZAHTEVA);
        Path cevOdgovor = mapa.resolve(IME_CEVI_ODGOVOR);
        Path pidDatoteka = mapa.resolve(IME_PID_DATOTEKE);

        zagotoviPoimenovanoCev(cevZahteva);
        zagotoviPoimenovanoCev(cevOdgovor);

        long mojPid = ProcessHandle.current().pid();
        Files.writeString(pidDatoteka, String.valueOf(mojPid), StandardCharsets.UTF_8);

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            try {
                Files.deleteIfExists(pidDatoteka);
            } catch (IOException ignored) {}
        }));

        System.out.printf("[PantryPalPipeWorker PID=%d] Strežniški proces aktiven.%n", mojPid);
        System.out.printf("  Cev za zahteve: %s%n", cevZahteva.toAbsolutePath());
        System.out.printf("  Cev za odgovore: %s%n", cevOdgovor.toAbsolutePath());
        System.out.flush();

        while (!Thread.currentThread().isInterrupted()) {
            try {
                String vrstica;
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(new FileInputStream(cevZahteva.toFile()), StandardCharsets.UTF_8))) {
                    vrstica = br.readLine();
                }

                if (vrstica == null || vrstica.isBlank()) {
                    continue;
                }

                long zacetek = System.currentTimeMillis();
                PipeZahteva zahteva = MAPPER.readValue(vrstica, PipeZahteva.class);

                if (zahteva.simulirajZakasnitevMs() > 0) {
                    Thread.sleep(Math.min(zahteva.simulirajZakasnitevMs(), 10_000));
                }

                PipeOdgovor odgovor = analizirajZalogo(
                        zahteva, mojPid, zacetek,
                        cevZahteva.toAbsolutePath().toString(),
                        cevOdgovor.toAbsolutePath().toString()
                );
                String odgovorJson = MAPPER.writeValueAsString(odgovor);

                try (BufferedWriter bw = new BufferedWriter(
                        new OutputStreamWriter(new FileOutputStream(cevOdgovor.toFile()), StandardCharsets.UTF_8))) {
                    bw.write(odgovorJson);
                    bw.newLine();
                    bw.flush();
                }
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception e) {
                System.err.println("[PantryPalPipeWorker] Napaka pri obdelavi sporočila: " + e.getMessage());
                try {
                    Thread.sleep(200);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }
    }

    public static void zagotoviPoimenovanoCev(Path pot) throws IOException, InterruptedException {
        if (Files.exists(pot)) {
            return;
        }
        String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
        if (os.contains("win")) {
            Files.createFile(pot);
            return;
        }
        Process p = new ProcessBuilder("mkfifo", pot.toAbsolutePath().toString())
                .redirectErrorStream(true)
                .start();
        int exit = p.waitFor();
        if (exit != 0 && !Files.exists(pot)) {
            throw new IOException("Ukaz mkfifo ni uspel (izhodna koda " + exit + ") za pot " + pot);
        }
    }

    public static PipeOdgovor analizirajZalogo(
            PipeZahteva zahteva,
            long streznikPid,
            long zacetekMs,
            String potReq,
            String potRes
    ) {
        LocalDate refDatum;
        try {
            refDatum = (zahteva.referencniDatum() == null || zahteva.referencniDatum().isBlank())
                    ? LocalDate.now()
                    : LocalDate.parse(zahteva.referencniDatum().trim());
        } catch (Exception e) {
            refDatum = LocalDate.now();
        }

        int pragDni = zahteva.pragNujnostiDni() <= 0 ? 7 : zahteva.pragNujnostiDni();
        int steviloOseb = Math.max(1, zahteva.steviloOseb());
        List<PipePostavka> zaloga = zahteva.zaloga() == null ? List.of() : zahteva.zaloga();

        List<PrioritetnoDejanje> nacrt = new ArrayList<>();
        Map<String, List<PipePostavka>> poKategorijah = new LinkedHashMap<>();
        Map<String, Integer> potekliPoKat = new HashMap<>();
        Map<String, Integer> kriticniPoKat = new HashMap<>();
        Map<String, Double> vrednostPoKat = new HashMap<>();

        int steviloPoteklih = 0;
        int steviloNujnih = 0;
        double ogrozenaVrednost = 0.0;
        double skupnaVrednost = 0.0;
        double tockeTveganja = 0.0;

        for (PipePostavka p : zaloga) {
            String kat = (p.kategorija() == null || p.kategorija().isBlank()) ? "Ostalo" : p.kategorija();
            poKategorijah.computeIfAbsent(kat, k -> new ArrayList<>()).add(p);

            double vrednost = oceniVrednostPostavke(p);
            skupnaVrednost += vrednost;
            vrednostPoKat.merge(kat, vrednost, Double::sum);

            LocalDate rok = null;
            if (p.rokUporabe() != null && !p.rokUporabe().isBlank()) {
                try {
                    rok = LocalDate.parse(p.rokUporabe().trim());
                } catch (Exception ignored) {}
            }

            if (rok != null) {
                int dni = (int) ChronoUnit.DAYS.between(refDatum, rok);
                if (dni < 0) {
                    steviloPoteklih++;
                    potekliPoKat.merge(kat, 1, Integer::sum);
                    ogrozenaVrednost += vrednost;
                    tockeTveganja += 18.0;
                    nacrt.add(new PrioritetnoDejanje(
                            p.id(), p.imeZivila(), kat, p.kolicina(), p.enota(),
                            rok.toString(), dni, "POTEKLO",
                            "Takojšnji pregled kakovosti",
                            "Rok potekel pred " + Math.abs(dni) + " dnevi – preveri vonj in videz ali izloči.",
                            zaokrozi(vrednost)
                    ));
                } else if (dni <= pragDni) {
                    steviloNujnih++;
                    kriticniPoKat.merge(kat, 1, Integer::sum);
                    ogrozenaVrednost += vrednost;
                    tockeTveganja += (dni <= 2 ? 14.0 : 9.0);
                    nacrt.add(new PrioritetnoDejanje(
                            p.id(), p.imeZivila(), kat, p.kolicina(), p.enota(),
                            rok.toString(), dni, dni <= 2 ? "KRITIČNO" : "NUJNO",
                            dni == 0 ? "Današnji obrok" : "V naslednjih " + Math.max(1, dni) + " dneh",
                            "Prednostno porabi " + p.imeZivila() + " (" + p.kolicina() + " " + p.enota()
                                    + ") za " + steviloOseb + " oseb(e).",
                            zaokrozi(vrednost)
                    ));
                } else if (dni <= pragDni * 2) {
                    tockeTveganja += 3.0;
                    nacrt.add(new PrioritetnoDejanje(
                            p.id(), p.imeZivila(), kat, p.kolicina(), p.enota(),
                            rok.toString(), dni, "OPOZORILO",
                            "Tedenski jedilnik",
                            "Vključi v načrt obrokov prihodnji teden (še " + dni + " dni).",
                            zaokrozi(vrednost)
                    ));
                }
            }
        }

        nacrt.sort(Comparator.comparingInt(PrioritetnoDejanje::dniDoPoteka));

        // Pametni nakupovalni seznam: manjkajoče osnovne kategorije ali nizka količina
        List<NakupovalnaPostavka> nakupovalni = new ArrayList<>();
        for (String osnovna : OSNOVNE_KATEGORIJE) {
            List<PipePostavka> vKat = poKategorijah.getOrDefault(osnovna, List.of());
            int poteklih = potekliPoKat.getOrDefault(osnovna, 0);
            int uporabnih = vKat.size() - poteklih;
            if (uporabnih <= 0) {
                double cena = OKVIRNA_CENA_PO_KATEGORIJI.getOrDefault(osnovna, 2.50) * Math.max(1, steviloOseb / 2.0);
                nakupovalni.add(new NakupovalnaPostavka(
                        "Osnovni izdelek (" + osnovna + ")",
                        osnovna,
                        steviloOseb + "× pakiranje",
                        vKat.isEmpty()
                                ? "Kategorija je popolnoma prazna v domači zalogi."
                                : "Vsi obstoječi izdelki v tej kategoriji imajo potekel rok.",
                        zaokrozi(cena),
                        "VISOKA"
                ));
            }
        }
        for (PipePostavka p : zaloga) {
            boolean nizkaZaloga = ("kos".equalsIgnoreCase(p.enota()) && p.kolicina() <= 2)
                    || ("l".equalsIgnoreCase(p.enota()) && p.kolicina() <= 1.0)
                    || ("g".equalsIgnoreCase(p.enota()) && p.kolicina() <= 250)
                    || ("ml".equalsIgnoreCase(p.enota()) && p.kolicina() <= 250);
            if (nizkaZaloga && nakupovalni.size() < 8) {
                double cena = OKVIRNA_CENA_PO_KATEGORIJI.getOrDefault(p.kategorija(), 2.40);
                nakupovalni.add(new NakupovalnaPostavka(
                        p.imeZivila(),
                        p.kategorija(),
                        Math.max(1, steviloOseb) + " " + p.enota(),
                        "Nizka preostala količina (" + p.kolicina() + " " + p.enota() + ").",
                        zaokrozi(cena),
                        "SREDNJA"
                ));
            }
        }

        List<AnalizaKategorije> analizaKat = new ArrayList<>();
        for (Map.Entry<String, List<PipePostavka>> entry : poKategorijah.entrySet()) {
            String kat = entry.getKey();
            int st = entry.getValue().size();
            int pot = potekliPoKat.getOrDefault(kat, 0);
            int krit = kriticniPoKat.getOrDefault(kat, 0);
            String ocena = pot > 0 ? "KRITIČNO" : (krit > 0 ? "POZOR" : "ODLIČNO");
            analizaKat.add(new AnalizaKategorije(
                    kat, st, krit, pot, zaokrozi(vrednostPoKat.getOrDefault(kat, 0.0)), ocena
            ));
        }

        int indeksTveganja = zaloga.isEmpty() ? 0 : Math.min(100, (int) Math.round(tockeTveganja));
        String stopnja = indeksTveganja >= 65 ? "KRITIČNO"
                : indeksTveganja >= 40 ? "VISOKO"
                : indeksTveganja >= 15 ? "SREDNJE"
                : "NIZKO";

        long trajanjeMs = Math.max(1, System.currentTimeMillis() - zacetekMs);

        return new PipeOdgovor(
                true,
                "USPEŠNO",
                "Strežniški proces (PID " + streznikPid + ") je prek poimenovane cevi analiziral "
                        + zaloga.size() + " zapisov zaloge v " + trajanjeMs + " ms.",
                zahteva.zahtevaId(),
                zahteva.odjemalecPid(),
                streznikPid,
                trajanjeMs,
                1,
                potReq,
                potRes,
                indeksTveganja,
                stopnja,
                zaokrozi(ogrozenaVrednost),
                zaokrozi(skupnaVrednost),
                steviloPoteklih,
                steviloNujnih,
                nacrt,
                nakupovalni,
                analizaKat,
                null,
                null
        );
    }

    private static double oceniVrednostPostavke(PipePostavka p) {
        double osnova = OKVIRNA_CENA_PO_KATEGORIJI.getOrDefault(p.kategorija(), 2.50);
        double faktor = switch (p.enota() == null ? "" : p.enota().toLowerCase(Locale.ROOT)) {
            case "g", "ml" -> Math.max(0.5, p.kolicina() / 500.0);
            case "kos" -> Math.max(0.5, p.kolicina() / 4.0);
            default -> Math.max(0.5, p.kolicina());
        };
        return osnova * Math.min(faktor, 5.0);
    }

    private static double zaokrozi(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
