package com.example.PantryPal.pipe;

import com.example.PantryPal.db.PantryPalDbService;
import com.example.PantryPal.pipe.PipeContracts.*;
import com.example.PantryPal.service.XmlService;
import com.example.PantryPal.vao.Trgovina;
import com.example.PantryPal.vao.Zaloga;
import com.example.PantryPal.vao.Zivilo;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Odjemalec za medprocesno komunikacijo prek poimenovanih cevi (Named Pipes – Naloga 7).
 *
 * Skrbi za:
 * - zagon in zaustavitev ločenega strežniškega OS procesa ({@link PantryPalPipeWorkerMain}),
 * - zaznavanje tudi ročno zagnanega zunanjega procesa prek PID datoteke,
 * - večkratni poskus (retry z zakasnitvijo) in strogo časovno omejitev (timeout),
 *   da uporabniška izkušnja ostane popolnoma nemotena, tudi če strežniški proces ni na voljo.
 */
@Service
public class PantryPalPipeClientService {
    private static final int MAKS_POSKUSOV = 3;
    private static final long ZAKASNITEV_MED_POSKUSI_MS = 250L;

    private final XmlService xmlService;
    private PantryPalDbService dbService;
    private final Path mapaCevi;
    private final Path cevZahteva;
    private final Path cevOdgovor;
    private final Path pidDatoteka;
    private final boolean autoStart;
    private final long timeoutMs;

    private final JsonMapper mapper = JsonMapper.builder().build();
    private final ReentrantLock pipeLock = new ReentrantLock();
    private final ExecutorService ioExecutor = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "pantrypal-pipe-io");
        t.setDaemon(true);
        return t;
    });

    private Process upravljaniStreznik;

    @Autowired
    public PantryPalPipeClientService(
            XmlService xmlService,
            @Value("${pantrypal.pipe.auto-start:true}") boolean autoStart,
            @Value("${pantrypal.pipe.timeout-ms:4000}") long timeoutMs
    ) {
        this(xmlService, Path.of(System.getProperty("java.io.tmpdir"), "pantrypal-pipes"), autoStart, timeoutMs);
    }

    public PantryPalPipeClientService(XmlService xmlService, Path mapaCevi, boolean autoStart, long timeoutMs) {
        this.xmlService = xmlService;
        this.mapaCevi = mapaCevi;
        this.cevZahteva = mapaCevi.resolve(PantryPalPipeWorkerMain.IME_CEVI_ZAHTEVA);
        this.cevOdgovor = mapaCevi.resolve(PantryPalPipeWorkerMain.IME_CEVI_ODGOVOR);
        this.pidDatoteka = mapaCevi.resolve(PantryPalPipeWorkerMain.IME_PID_DATOTEKE);
        this.autoStart = autoStart;
        this.timeoutMs = Math.max(500L, timeoutMs);
    }

    @Autowired(required = false)
    public void setDbService(PantryPalDbService dbService) {
        this.dbService = dbService;
    }

    @PostConstruct
    public void inicializacija() {
        try {
            Files.createDirectories(mapaCevi);
            PantryPalPipeWorkerMain.zagotoviPoimenovanoCev(cevZahteva);
            PantryPalPipeWorkerMain.zagotoviPoimenovanoCev(cevOdgovor);
            if (autoStart) {
                zazeniStrezniskiProces();
            }
        } catch (Exception e) {
            System.err.println("[PantryPalPipeClient] Inicializacija poimenovanih cevi ni uspela: " + e.getMessage());
        }
    }

    @PreDestroy
    public void zapri() {
        ustaviStrezniskiProces();
        ioExecutor.shutdownNow();
    }

    public synchronized PipeStatusOdgovor zazeniStrezniskiProces() {
        try {
            Files.createDirectories(mapaCevi);
            PantryPalPipeWorkerMain.zagotoviPoimenovanoCev(cevZahteva);
            PantryPalPipeWorkerMain.zagotoviPoimenovanoCev(cevOdgovor);

            Long obstojecPid = preberiAktivniStreznikPid();
            if (obstojecPid != null) {
                return pridobiStatus();
            }

            String javaBin = Path.of(System.getProperty("java.home"), "bin", "java").toString();
            String classpath = System.getProperty("java.class.path");

            ProcessBuilder pb = new ProcessBuilder(
                    javaBin,
                    "-cp", classpath,
                    PantryPalPipeWorkerMain.class.getName(),
                    mapaCevi.toAbsolutePath().toString()
            );
            pb.redirectErrorStream(true);
            upravljaniStreznik = pb.start();

            // Preberi izpis delavskega procesa asinhrono, da se buffer ne napolni
            Process p = upravljaniStreznik;
            ioExecutor.submit(() -> {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
                    while (br.readLine() != null) {
                        // potroši izhod delavca
                    }
                } catch (IOException ignored) {}
            });

            // Počakaj največ 3 sekunde, da ločen proces zapiše svoj PID in odpre poimenovano cev
            long meja = System.currentTimeMillis() + 3000L;
            while (System.currentTimeMillis() < meja) {
                if (preberiAktivniStreznikPid() != null) {
                    Thread.sleep(150);
                    break;
                }
                Thread.sleep(100);
            }
        } catch (Exception e) {
            return new PipeStatusOdgovor(
                    false,
                    ProcessHandle.current().pid(),
                    null,
                    cevZahteva.toAbsolutePath().toString(),
                    cevOdgovor.toAbsolutePath().toString(),
                    Files.exists(cevZahteva),
                    Files.exists(cevOdgovor),
                    System.getProperty("os.name", "Unknown"),
                    "NAPAKA_ZAGONA",
                    "Zagon ločenega strežniškega procesa ni uspel: " + e.getMessage()
            );
        }
        return pridobiStatus();
    }

    public synchronized PipeStatusOdgovor ustaviStrezniskiProces() {
        if (upravljaniStreznik != null) {
            upravljaniStreznik.destroyForcibly();
            try {
                upravljaniStreznik.waitFor(1500, TimeUnit.MILLISECONDS);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
            }
            upravljaniStreznik = null;
        }
        Long zunanjiPid = preberiAktivniStreznikPid();
        if (zunanjiPid != null) {
            ProcessHandle.of(zunanjiPid).ifPresent(ProcessHandle::destroyForcibly);
        }
        try {
            Files.deleteIfExists(pidDatoteka);
        } catch (IOException ignored) {}
        return pridobiStatus();
    }

    public PipeStatusOdgovor pridobiStatus() {
        long odjemalecPid = ProcessHandle.current().pid();
        Long streznikPid = preberiAktivniStreznikPid();
        boolean aktiven = streznikPid != null;
        boolean reqOk = Files.exists(cevZahteva);
        boolean resOk = Files.exists(cevOdgovor);

        String stanje = aktiven ? "POVEZANO" : "STREZNIK_NI_DOSTOPEN";
        String sporocilo = aktiven
                ? "Ločeni strežniški proces (PID " + streznikPid + ") posluša na poimenovanih ceveh."
                : "Strežniški proces trenutno ni zagnan. Aplikacija ostaja odzivna – zaženi proces ali poskusi znova pozneje.";

        return new PipeStatusOdgovor(
                aktiven,
                odjemalecPid,
                streznikPid,
                cevZahteva.toAbsolutePath().toString(),
                cevOdgovor.toAbsolutePath().toString(),
                reqOk,
                resOk,
                System.getProperty("os.name", "Unknown"),
                stanje,
                sporocilo
        );
    }

    public PipeOdgovor izvediAnalizoPrekCevi(
            String referencniDatum,
            int steviloOseb,
            int pragNujnostiDni,
            double dnevniProracunEur,
            int simulirajZakasnitevMs
    ) {
        long odjemalecPid = ProcessHandle.current().pid();
        String zahtevaId = "pipe-" + UUID.randomUUID().toString().substring(0, 8);
        List<PipePostavka> zaloga = naloziTrenutnoZalogoZaCev();

        PipeZahteva zahteva = new PipeZahteva(
                zahtevaId,
                odjemalecPid,
                Instant.now().toString(),
                (referencniDatum == null || referencniDatum.isBlank()) ? "2026-10-27" : referencniDatum.trim(),
                Math.clamp(steviloOseb, 1, 12),
                Math.clamp(pragNujnostiDni, 1, 60),
                Math.max(1.0, dnevniProracunEur),
                Math.clamp(simulirajZakasnitevMs, 0, 8000),
                zaloga
        );

        String zahtevaJson;
        try {
            zahtevaJson = mapper.writeValueAsString(zahteva);
        } catch (Exception e) {
            return napakaOdgovor("NAPAKA_SERIALIZACIJE", "Serializacija zahteve ni uspela: " + e.getMessage(),
                    zahtevaId, odjemalecPid, 0, "");
        }

        // Večkratni poskus (retry z zakasnitvijo), če se proces ravno zaganja ali ni takoj na voljo
        for (int poskus = 1; poskus <= MAKS_POSKUSOV; poskus++) {
            Long streznikPid = preberiAktivniStreznikPid();
            if (streznikPid == null || !Files.exists(cevZahteva) || !Files.exists(cevOdgovor)) {
                if (poskus < MAKS_POSKUSOV) {
                    try {
                        Thread.sleep(ZAKASNITEV_MED_POSKUSI_MS);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                    continue;
                }
                return napakaOdgovor(
                        "STREZNIK_NI_DOSTOPEN",
                        "Strežniški proces poimenovane cevi po " + MAKS_POSKUSOV
                                + " poskusih ni na voljo. Uporabniška izkušnja ostaja nemotena – zaženi strežniški proces in poskusi znova.",
                        zahtevaId,
                        odjemalecPid,
                        poskus,
                        zahtevaJson
                );
            }

            try {
                PipeOdgovor odziv = posljiInPreberiZCasovnoOmejitvijo(zahtevaJson, poskus);
                return new PipeOdgovor(
                        odziv.uspeh(),
                        odziv.stanje(),
                        odziv.sporocilo(),
                        odziv.zahtevaId(),
                        odziv.odjemalecPid(),
                        odziv.streznikPid(),
                        odziv.casObdelaveMs(),
                        poskus,
                        odziv.potCeviZahteva(),
                        odziv.potCeviOdgovor(),
                        odziv.indeksTveganjaZavrzenja(),
                        odziv.stopnjaTveganja(),
                        odziv.ocenjenaVrednostOgrozeneHraneEur(),
                        odziv.skupnaOcenjenaVrednostZalogeEur(),
                        odziv.steviloPoteklih(),
                        odziv.steviloNujnih(),
                        odziv.prioritetniNacrtPorabe(),
                        odziv.predlaganiNakupovalniSeznam(),
                        odziv.analizaPoKategorijah(),
                        zahtevaJson,
                        odziv.suroviOdgovorJson()
                );
            } catch (TimeoutException te) {
                return napakaOdgovor(
                        "CASOVNA_OMEJITEV",
                        "Strežniški proces ni odgovoril prek poimenovane cevi v " + timeoutMs
                                + " ms (zahteva varno prekinjena brez zamrznitve aplikacije).",
                        zahtevaId,
                        odjemalecPid,
                        poskus,
                        zahtevaJson
                );
            } catch (Exception e) {
                if (poskus == MAKS_POSKUSOV) {
                    return napakaOdgovor(
                            "NAPAKA_KOMUNIKACIJE",
                            "Komunikacija prek poimenovane cevi ni uspela po " + poskus + " poskusih: " + e.getMessage(),
                            zahtevaId,
                            odjemalecPid,
                            poskus,
                            zahtevaJson
                    );
                }
                try {
                    Thread.sleep(ZAKASNITEV_MED_POSKUSI_MS);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }

        return napakaOdgovor(
                "STREZNIK_NI_DOSTOPEN",
                "Strežniški proces poimenovane cevi ni dosegljiv.",
                zahtevaId,
                odjemalecPid,
                MAKS_POSKUSOV,
                zahtevaJson
        );
    }

    private PipeOdgovor posljiInPreberiZCasovnoOmejitvijo(String zahtevaJson, int poskus) throws Exception {
        if (!pipeLock.tryLock(timeoutMs, TimeUnit.MILLISECONDS)) {
            throw new TimeoutException("Poimenovana cev je zasedena z drugo zahtevo.");
        }
        try {
            Future<PipeOdgovor> future = ioExecutor.submit(() -> {
                try (BufferedWriter bw = new BufferedWriter(
                        new OutputStreamWriter(new FileOutputStream(cevZahteva.toFile()), StandardCharsets.UTF_8))) {
                    bw.write(zahtevaJson);
                    bw.newLine();
                    bw.flush();
                }

                String vrsticaOdgovora;
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(new FileInputStream(cevOdgovor.toFile()), StandardCharsets.UTF_8))) {
                    vrsticaOdgovora = br.readLine();
                }

                if (vrsticaOdgovora == null || vrsticaOdgovora.isBlank()) {
                    throw new IOException("Strežniški proces je zaprl cev brez odgovora.");
                }
                PipeOdgovor parsiran = mapper.readValue(vrsticaOdgovora, PipeOdgovor.class);
                return new PipeOdgovor(
                        parsiran.uspeh(),
                        parsiran.stanje(),
                        parsiran.sporocilo(),
                        parsiran.zahtevaId(),
                        parsiran.odjemalecPid(),
                        parsiran.streznikPid(),
                        parsiran.casObdelaveMs(),
                        poskus,
                        parsiran.potCeviZahteva(),
                        parsiran.potCeviOdgovor(),
                        parsiran.indeksTveganjaZavrzenja(),
                        parsiran.stopnjaTveganja(),
                        parsiran.ocenjenaVrednostOgrozeneHraneEur(),
                        parsiran.skupnaOcenjenaVrednostZalogeEur(),
                        parsiran.steviloPoteklih(),
                        parsiran.steviloNujnih(),
                        parsiran.prioritetniNacrtPorabe(),
                        parsiran.predlaganiNakupovalniSeznam(),
                        parsiran.analizaPoKategorijah(),
                        zahtevaJson,
                        vrsticaOdgovora
                );
            });

            try {
                return future.get(timeoutMs, TimeUnit.MILLISECONDS);
            } catch (TimeoutException te) {
                future.cancel(true);
                throw te;
            } catch (ExecutionException ee) {
                Throwable cause = ee.getCause();
                if (cause instanceof Exception ex) throw ex;
                throw new RuntimeException(cause);
            }
        } finally {
            pipeLock.unlock();
        }
    }

    private Long preberiAktivniStreznikPid() {
        if (upravljaniStreznik != null && upravljaniStreznik.isAlive()) {
            return upravljaniStreznik.pid();
        }
        if (Files.isRegularFile(pidDatoteka)) {
            try {
                long pid = Long.parseLong(Files.readString(pidDatoteka, StandardCharsets.UTF_8).trim());
                boolean ziv = ProcessHandle.of(pid).map(ProcessHandle::isAlive).orElse(false);
                if (ziv) {
                    return pid;
                }
                Files.deleteIfExists(pidDatoteka);
            } catch (Exception ignored) {}
        }
        return null;
    }

    private List<PipePostavka> naloziTrenutnoZalogoZaCev() {
        try {
            List<Zivilo> zivila = dbService != null
                    ? dbService.pridobiVsaZivilaVao()
                    : xmlService.preberiZivila(podatkovnaPot("zivila.xml"));
            List<Trgovina> trgovine = dbService != null
                    ? dbService.pridobiVseTrgovineVao()
                    : xmlService.preberiTrgovine(podatkovnaPot("trgovine.xml"));
            List<Zaloga> zaloga = dbService != null
                    ? dbService.pridobiVsoZalogoVao()
                    : xmlService.preberiZalogo(podatkovnaPot("zaloga.xml"));

            Map<String, Zivilo> zMap = new HashMap<>();
            for (Zivilo z : zivila) zMap.put(z.getId(), z);
            Map<String, Trgovina> tMap = new HashMap<>();
            for (Trgovina t : trgovine) tMap.put(t.getId(), t);

            List<PipePostavka> rezultat = new ArrayList<>();
            for (Zaloga z : zaloga) {
                Zivilo ziv = zMap.get(z.getZiviloId());
                Trgovina trg = tMap.get(z.getTrgovinaId());
                if (ziv != null) {
                    rezultat.add(new PipePostavka(
                            z.getId(),
                            ziv.getIme(),
                            ziv.getKategorija(),
                            z.getKolicina(),
                            ziv.getEnota(),
                            trg == null ? "Neznana trgovina" : trg.getIme(),
                            z.getDatumNakupa() == null ? "" : z.getDatumNakupa().toString(),
                            z.getRokUporabe() == null ? "" : z.getRokUporabe().toString()
                    ));
                }
            }
            return rezultat;
        } catch (Exception e) {
            return List.of();
        }
    }

    private Path podatkovnaPot(String imeDatoteke) {
        Path neposredna = Path.of("data", imeDatoteke);
        return Files.exists(neposredna) ? neposredna : Path.of("Backend", "data", imeDatoteke);
    }

    private PipeOdgovor napakaOdgovor(
            String stanje, String sporocilo, String zahtevaId,
            long odjemalecPid, int poskusi, String zahtevaJson
    ) {
        return new PipeOdgovor(
                false,
                stanje,
                sporocilo,
                zahtevaId,
                odjemalecPid,
                -1L,
                0L,
                poskusi,
                cevZahteva.toAbsolutePath().toString(),
                cevOdgovor.toAbsolutePath().toString(),
                0,
                "NEDOSTOPNO",
                0.0,
                0.0,
                0,
                0,
                List.of(),
                List.of(),
                List.of(),
                zahtevaJson,
                ""
        );
    }
}
