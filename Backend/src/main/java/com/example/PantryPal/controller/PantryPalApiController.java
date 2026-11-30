package com.example.PantryPal.controller;

import com.example.PantryPal.db.PantryPalDbService;
import com.example.PantryPal.db.entity.ZalogaEntity;
import com.example.PantryPal.db.entity.ZiviloEntity;
import com.example.PantryPal.grpc.PantryPalGrpcClientService;
import com.example.PantryPal.grpc.PantryPalGrpcServerService;
import com.example.PantryPal.grpc.generated.PantryPalProto.*;
import com.example.PantryPal.llm.GeminiService;
import com.example.PantryPal.sync.AzurnostPodatkovService;
import io.grpc.stub.StreamObserver;
import com.example.PantryPal.odprtipodatki.GrafService;
import com.example.PantryPal.odprtipodatki.OdpadnaHranaService;
import com.example.PantryPal.service.FilterService;
import com.example.PantryPal.service.IzvozService;
import com.example.PantryPal.service.ReceptParserService;
import com.example.PantryPal.service.XmlService;
import com.example.PantryPal.vao.Trgovina;
import com.example.PantryPal.vao.Zaloga;
import com.example.PantryPal.vao.Zivilo;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * REST kontroler za komunikacijo med Vite + React + TypeScript frontendom in Spring Boot zaledjem.
 * Pokriva vse 4 naloge:
 * - Naloga 1: XML branje, povezovanje prek ID-jev, filtriranje ter izvoz v filtrirano.json in filtrirano.xml
 * - Naloga 2: Spletni parser receptov (Kulinarika.net) in pregled zajetih receptov
 * - Naloga 3: Odprti podatki SURS v formatu PCAXIS (.px), filtriranje, agregacija in prikaz z Chart.js
 * - Naloga 4: Dinamični prompt in strukturirani JSON podatki iz Google Gemini, deserializirani v AiOdgovor
 */
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class PantryPalApiController {

    private final XmlService xmlService;
    private final FilterService filterService;
    private final IzvozService izvozService;
    private final ReceptParserService receptParserService;
    private final OdpadnaHranaService odpadnaHranaService;
    private final GrafService grafService;
    private final GeminiService geminiService;
    private final PantryPalGrpcClientService grpcClientService;
    private final PantryPalGrpcServerService grpcServerService;
    private final PantryPalDbService dbService;
    private final AzurnostPodatkovService azurnostService;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public PantryPalApiController(
            XmlService xmlService,
            FilterService filterService,
            IzvozService izvozService,
            ReceptParserService receptParserService,
            OdpadnaHranaService odpadnaHranaService,
            GrafService grafService,
            GeminiService geminiService,
            PantryPalGrpcClientService grpcClientService,
            PantryPalGrpcServerService grpcServerService,
            PantryPalDbService dbService,
            AzurnostPodatkovService azurnostService
    ) {
        this.xmlService = xmlService;
        this.filterService = filterService;
        this.izvozService = izvozService;
        this.receptParserService = receptParserService;
        this.odpadnaHranaService = odpadnaHranaService;
        this.grafService = grafService;
        this.geminiService = geminiService;
        this.grpcClientService = grpcClientService;
        this.grpcServerService = grpcServerService;
        this.dbService = dbService;
        this.azurnostService = azurnostService;
    }

    public record ZalogaUstvariAliPosodobiZahteva(
            String ziviloId,
            String novoImeZivila,
            String novaKategorija,
            String novaEnota,
            String novOpis,
            String trgovinaId,
            Double kolicina,
            String datumNakupa,
            String rokUporabe,
            String opomba
    ) {}

    public record GrpcKolicinaZahteva(
            String zapisId,
            Double spremembaKolicine,
            String referencniDatum
    ) {}

    public record LlmObrazecZahteva(
            String vrstaObroka,
            Integer najvecjiCasMin,
            Integer steviloPorcij,
            String prehranskeOmejitve,
            String poudarek,
            String dodatnaZelja,
            String casBrskalnika,
            String casovniPas,
            String jezikBrskalnika
    ) {}

    public record ParserZahteva(Integer stevilo) {}

    public record ZalogaPrikaz(
            String id,
            String ziviloId,
            String imeZivila,
            String kategorija,
            String opisZivila,
            double kolicina,
            String enota,
            String trgovinaId,
            String imeTrgovine,
            String kraj,
            String datumNakupa,
            String rokUporabe,
            String opomba
    ) {}

    private Path podatkovnaPot(String... deli) {
        Path neposredna = Path.of("data", deli);
        return Files.exists(neposredna) ? neposredna : Path.of("Backend", "data").resolve(Path.of("", deli));
    }

    // ==================== NALOGA 1 & NALOGA 6: XML/JSON + MySQL JPA CRUD ====================

    @GetMapping("/zaloga")
    public ResponseEntity<?> pridobiZalogo(
            @RequestParam(required = false) String datum,
            @RequestParam(required = false) String trgovinaId,
            @RequestParam(required = false) String ziviloId,
            @RequestParam(required = false) String iskanje
    ) {
        try {
            List<Zivilo> zivila = dbService.pridobiVsaZivilaVao();
            List<Trgovina> trgovine = dbService.pridobiVseTrgovineVao();
            List<ZalogaEntity> vseEntitete = dbService.vsaZaloga();
            Map<String, String> opombePoId = new HashMap<>();
            List<Zaloga> zaloga = new ArrayList<>();
            for (ZalogaEntity e : vseEntitete) {
                opombePoId.put(e.getId(), e.getOpomba() == null ? "" : e.getOpomba());
                Zaloga z = new Zaloga();
                z.setId(e.getId());
                z.setZiviloId(e.getZiviloId());
                z.setTrgovinaId(e.getTrgovinaId());
                z.setKolicina(e.getKolicina());
                z.setDatumNakupa(e.getDatumNakupa());
                z.setRokUporabe(e.getRokUporabe());
                zaloga.add(z);
            }

            if (datum != null && !datum.isBlank()) {
                zaloga = filterService.poDatumu(zaloga, LocalDate.parse(datum.trim()));
            }
            if (trgovinaId != null && !trgovinaId.isBlank()) {
                zaloga = filterService.poTrgovini(zaloga, trgovinaId.trim());
            }
            if (ziviloId != null && !ziviloId.isBlank()) {
                zaloga = filterService.poZivilu(zaloga, ziviloId.trim());
            }

            Map<String, Zivilo> zivilaPoId = new HashMap<>();
            for (Zivilo z : zivila) zivilaPoId.put(z.getId(), z);

            Map<String, Trgovina> trgovinePoId = new HashMap<>();
            for (Trgovina t : trgovine) trgovinePoId.put(t.getId(), t);

            String q = iskanje == null ? "" : iskanje.trim().toLowerCase(Locale.ROOT);
            List<Zaloga> filtriranaZaloga = new ArrayList<>();
            List<ZalogaPrikaz> postavke = new ArrayList<>();
            for (Zaloga zapis : zaloga) {
                Zivilo z = zivilaPoId.get(zapis.getZiviloId());
                Trgovina t = trgovinePoId.get(zapis.getTrgovinaId());
                if (z != null && t != null) {
                    String opomba = opombePoId.getOrDefault(zapis.getId(), "");
                    if (!q.isEmpty()) {
                        boolean ujema = (z.getIme() != null && z.getIme().toLowerCase(Locale.ROOT).contains(q))
                                || (z.getKategorija() != null && z.getKategorija().toLowerCase(Locale.ROOT).contains(q))
                                || (t.getIme() != null && t.getIme().toLowerCase(Locale.ROOT).contains(q))
                                || (opomba.toLowerCase(Locale.ROOT).contains(q));
                        if (!ujema) continue;
                    }
                    filtriranaZaloga.add(zapis);
                    postavke.add(new ZalogaPrikaz(
                            zapis.getId(),
                            z.getId(),
                            z.getIme(),
                            z.getKategorija(),
                            z.getOpis(),
                            zapis.getKolicina(),
                            z.getEnota(),
                            t.getId(),
                            t.getIme(),
                            t.getKraj(),
                            zapis.getDatumNakupa() == null ? "" : zapis.getDatumNakupa().toString(),
                            zapis.getRokUporabe() == null ? null : zapis.getRokUporabe().toString(),
                            opomba
                    ));
                }
            }

            Path jsonPot = Path.of("filtrirano.json");
            Path xmlPot = Path.of("filtrirano.xml");
            String izvozenJson = "";
            String izvozenXml = "";
            try {
                izvozService.izvoziJson(filtriranaZaloga, zivilaPoId, trgovinePoId, jsonPot);
                izvozService.izvoziXml(filtriranaZaloga, zivilaPoId, trgovinePoId, xmlPot);
                izvozenJson = Files.readString(jsonPot, StandardCharsets.UTF_8);
                izvozenXml = Files.readString(xmlPot, StandardCharsets.UTF_8);
            } catch (Exception ignored) {
            }

            return ResponseEntity.ok(Map.of(
                    "zivila", zivila,
                    "trgovine", trgovine,
                    "postavke", postavke,
                    "filtriranoJson", izvozenJson,
                    "filtriranoXml", izvozenXml
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", "Napaka pri nalaganju zaloge: " + e.getMessage()));
        }
    }

    @PostMapping("/zaloga")
    public ResponseEntity<?> dodajZalogo(@RequestBody ZalogaUstvariAliPosodobiZahteva req) {
        try {
            if (req == null) {
                return ResponseEntity.badRequest().body(Map.of("napaka", "Manjkajo podatki zapisa zaloge."));
            }
            String ziviloId = req.ziviloId();
            if ((ziviloId == null || ziviloId.isBlank()) && req.novoImeZivila() != null && !req.novoImeZivila().isBlank()) {
                ZiviloEntity ustvarjeno = dbService.ustvariAliNajdiZivilo(
                        req.novoImeZivila(), req.novaKategorija(), req.novaEnota(), req.novOpis(), null, null, null
                );
                ziviloId = ustvarjeno.getId();
            }
            LocalDate datumNakupa = (req.datumNakupa() == null || req.datumNakupa().isBlank())
                    ? LocalDate.now()
                    : LocalDate.parse(req.datumNakupa().trim());
            LocalDate rokUporabe = (req.rokUporabe() == null || req.rokUporabe().isBlank())
                    ? null
                    : LocalDate.parse(req.rokUporabe().trim());

            ZalogaEntity shranjena = dbService.dodajZalogo(
                    ziviloId, req.trgovinaId(), req.kolicina(), datumNakupa, rokUporabe, req.opomba()
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(shranjena);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", "Dodajanje zapisa v bazo ni uspelo: " + e.getMessage()));
        }
    }

    @PutMapping("/zaloga/{id}")
    public ResponseEntity<?> posodobiZalogo(
            @PathVariable String id,
            @RequestBody ZalogaUstvariAliPosodobiZahteva req
    ) {
        try {
            LocalDate datumNakupa = (req.datumNakupa() == null || req.datumNakupa().isBlank())
                    ? null
                    : LocalDate.parse(req.datumNakupa().trim());
            LocalDate rokUporabe = (req.rokUporabe() == null || req.rokUporabe().isBlank())
                    ? null
                    : LocalDate.parse(req.rokUporabe().trim());

            ZalogaEntity posodobljena = dbService.posodobiZalogo(
                    id, req.ziviloId(), req.trgovinaId(), req.kolicina(), datumNakupa, rokUporabe, req.opomba()
            );
            return ResponseEntity.ok(posodobljena);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", "Posodobitev zapisa ni uspela: " + e.getMessage()));
        }
    }

    @DeleteMapping("/zaloga/{id}")
    public ResponseEntity<?> izbrisiZalogo(@PathVariable String id) {
        try {
            dbService.izbrisiZalogo(id);
            return ResponseEntity.ok(Map.of("izbrisano", true, "id", id));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", "Brisanje zapisa ni uspelo: " + e.getMessage()));
        }
    }

    // ==================== NALOGA 2: Spletni parser receptov ====================

    @GetMapping("/recepti")
    public ResponseEntity<?> pridobiRecepte() {
        try {
            Path receptiPot = podatkovnaPot("recepti", "recepti.json");
            Path porociloPot = podatkovnaPot("recepti", "porocilo.json");

            JsonNode recepti = Files.exists(receptiPot)
                    ? mapper.readTree(receptiPot.toFile())
                    : mapper.createArrayNode();
            JsonNode porocilo = Files.exists(porociloPot)
                    ? mapper.readTree(porociloPot.toFile())
                    : mapper.createObjectNode();

            return ResponseEntity.ok(Map.of(
                    "recepti", recepti,
                    "porocilo", porocilo
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("napaka", "Branje lokalne zbirke receptov ni uspelo: " + e.getMessage()));
        }
    }

    @PostMapping("/recepti/zajemi")
    public ResponseEntity<?> zajemiRecepte(@RequestBody(required = false) ParserZahteva zahteva) {
        int stevilo = (zahteva == null || zahteva.stevilo() == null) ? 5 : zahteva.stevilo();
        try {
            receptParserService.zajemiRecepte(stevilo);
            azurnostService.zabeleziOsvezitev(
                    AzurnostPodatkovService.VIR_KULINARIKA, stevilo, "AŽURNO",
                    "Spletni parser uspešno zajel sveže recepte s Kulinarika.net."
            );
            return pridobiRecepte();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", "Zajem receptov ni uspel: " + e.getMessage()));
        }
    }

    // ==================== NALOGA 3: Odprti podatki (PCAXIS) ====================

    @GetMapping("/odprti-podatki")
    public ResponseEntity<?> pridobiOdprtePodatke(
            @RequestParam(required = false) Integer od,
            @RequestParam(required = false) Integer doLeta,
            @RequestParam(required = false) Integer primerjalnoLeto,
            @RequestParam(required = false) List<String> kode
    ) {
        try {
            OdpadnaHranaService.Odgovor odgovor = odpadnaHranaService.pridobi(od, doLeta, primerjalnoLeto, kode);
            azurnostService.zabeleziOsvezitev(
                    AzurnostPodatkovService.VIR_SURS,
                    odgovor.podatki().size(),
                    odgovor.lokalnaKopija() ? "PREDPOMNJENO" : "AŽURNO",
                    odgovor.lokalnaKopija()
                            ? "Prikazana lokalna kopija 2780705S.px."
                            : "Dinamično osveženo s portala SURS/OPSI."
            );
            try {
                Path izhod = Path.of("izhod", "naloga3");
                Files.createDirectories(izhod);
                grafService.shrani(odgovor, izhod);
                mapper.writerWithDefaultPrettyPrinter()
                        .writeValue(izhod.resolve("odpadna-hrana.json").toFile(), odgovor);
            } catch (Exception ignored) {
            }
            return ResponseEntity.ok(odgovor);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", e.getMessage()));
        }
    }

    // ==================== NALOGA 4: LLM (Google Gemini) ====================

    @PostMapping("/llm/prompt")
    public ResponseEntity<?> predogledPrompta(@RequestBody LlmObrazecZahteva telo) {
        try {
            GeminiService.Zahteva zahteva = pretvoriZahtevo(telo);
            String kontekst = sestaviKontekstBrskalnika(telo);
            List<GeminiService.PostavkaZaloge> zaloga = geminiService.naloziTrenutnoZalogo();
            String prompt = geminiService.sestaviPrompt(zahteva, zaloga, LocalDateTime.now(), kontekst);
            return ResponseEntity.ok(Map.of(
                    "prompt", prompt,
                    "model", geminiService.pridobiModel(),
                    "imaApiKljuc", geminiService.imaApiKljuc(),
                    "zaloga", zaloga
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", e.getMessage()));
        }
    }

    @PostMapping("/llm/predlogi")
    public ResponseEntity<?> pridobiAiPredloge(@RequestBody LlmObrazecZahteva telo) {
        try {
            GeminiService.Zahteva zahteva = pretvoriZahtevo(telo);
            String kontekst = sestaviKontekstBrskalnika(telo);
            GeminiService.Rezultat rezultat = geminiService.pridobiPredloge(zahteva, kontekst);
            azurnostService.zabeleziOsvezitev(
                    AzurnostPodatkovService.VIR_GEMINI,
                    rezultat.odgovor() != null && rezultat.odgovor().recepti() != null
                            ? rezultat.odgovor().recepti().size() : 1,
                    "AŽURNO",
                    "Pridobljeni sveži dinamični predlogi iz Google Gemini (" + rezultat.model() + ")."
            );

            try {
                Path izhod = Path.of("izhod", "naloga4");
                Files.createDirectories(izhod);
                mapper.writerWithDefaultPrettyPrinter()
                        .writeValue(izhod.resolve("ai-predlogi.json").toFile(), rezultat);
            } catch (IOException ignored) {
            }

            return ResponseEntity.ok(rezultat);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", e.getMessage()));
        }
    }

    private GeminiService.Zahteva pretvoriZahtevo(LlmObrazecZahteva t) {
        GeminiService.Zahteva privzeta = GeminiService.Zahteva.privzeta();
        if (t == null) return privzeta;
        return new GeminiService.Zahteva(
                (t.vrstaObroka() == null || t.vrstaObroka().isBlank()) ? privzeta.vrstaObroka() : t.vrstaObroka().trim(),
                t.najvecjiCasMin() == null ? privzeta.najvecjiCasMin() : t.najvecjiCasMin(),
                t.steviloPorcij() == null ? privzeta.steviloPorcij() : t.steviloPorcij(),
                (t.prehranskeOmejitve() == null || t.prehranskeOmejitve().isBlank()) ? privzeta.prehranskeOmejitve() : t.prehranskeOmejitve().trim(),
                (t.poudarek() == null || t.poudarek().isBlank()) ? privzeta.poudarek() : t.poudarek().trim(),
                t.dodatnaZelja() == null ? "" : t.dodatnaZelja().trim()
        );
    }

    private String sestaviKontekstBrskalnika(LlmObrazecZahteva t) {
        if (t == null) return "";
        List<String> deli = new ArrayList<>();
        if (t.casBrskalnika() != null && !t.casBrskalnika().isBlank()) {
            deli.add("lokalni čas v brskalniku=" + t.casBrskalnika().trim());
        }
        if (t.casovniPas() != null && !t.casovniPas().isBlank()) {
            deli.add("časovni pas=" + t.casovniPas().trim());
        }
        if (t.jezikBrskalnika() != null && !t.jezikBrskalnika().isBlank()) {
            deli.add("jezik=" + t.jezikBrskalnika().trim());
        }
        return String.join(", ", deli);
    }

    // ==================== NALOGA 5: gRPC storitve in pretakanje ====================

    @GetMapping("/grpc/proto")
    public ResponseEntity<?> pridobiProtoDatoteko() {
        try {
            Path protoPot = Path.of("src", "main", "proto", "pantrypal.proto");
            if (!Files.exists(protoPot)) {
                protoPot = Path.of("Backend", "src", "main", "proto", "pantrypal.proto");
            }
            String vsebina = Files.exists(protoPot)
                    ? Files.readString(protoPot, StandardCharsets.UTF_8)
                    : "// pantrypal.proto ni najden";
            return ResponseEntity.ok(Map.of(
                    "imeDatoteke", "pantrypal.proto",
                    "grpcPort", grpcServerService.pridobiPort(),
                    "vsebina", vsebina
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("napaka", "Branje .proto datoteke ni uspelo: " + e.getMessage()));
        }
    }

    @GetMapping("/grpc/kategorija")
    public ResponseEntity<?> grpcZalogaPoKategoriji(
            @RequestParam(required = false) String kategorija,
            @RequestParam(required = false) String referencniDatum
    ) {
        try {
            SeznamZalogeOdgovor rezultat =
                    grpcClientService.pridobiZalogoPoKategoriji(kategorija, referencniDatum);
            return ResponseEntity.ok(rezultat);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", "gRPC klic PridobiZalogoPoKategoriji ni uspel: " + e.getMessage()));
        }
    }

    @GetMapping("/grpc/statistika")
    public ResponseEntity<?> grpcStatistikaZaloge(
            @RequestParam(required = false) String referencniDatum,
            @RequestParam(defaultValue = "7") int pragDni
    ) {
        try {
            StatistikaOdgovor rezultat =
                    grpcClientService.izracunajStatistikoZaloge(referencniDatum, pragDni);
            return ResponseEntity.ok(rezultat);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", "gRPC klic IzracunajStatistikoZaloge ni uspel: " + e.getMessage()));
        }
    }

    @PostMapping("/grpc/kolicina")
    public ResponseEntity<?> grpcPosodobiKolicino(@RequestBody GrpcKolicinaZahteva zahteva) {
        if (zahteva == null || zahteva.zapisId() == null || zahteva.zapisId().isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("napaka", "Manjka ID zapisa zaloge (npr. z-1)."));
        }
        double sprememba = zahteva.spremembaKolicine() == null ? 0.0 : zahteva.spremembaKolicine();
        try {
            PostavkaZalogeMsg rezultat = grpcClientService.posodobiKolicino(
                    zahteva.zapisId().trim(),
                    sprememba,
                    zahteva.referencniDatum()
            );
            return ResponseEntity.ok(rezultat);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", "gRPC klic PosodobiKolicino ni uspel: " + e.getMessage()));
        }
    }

    @GetMapping(value = "/grpc/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter grpcSpremljajKriticnoZalogoStream(
            @RequestParam(required = false) String referencniDatum,
            @RequestParam(defaultValue = "350") int zakasnitevMs,
            @RequestParam(defaultValue = "false") boolean samoKriticni
    ) {
        SseEmitter emitter = new SseEmitter(60_000L);
        grpcClientService.spremljajKriticnoZalogoStreamAsync(
                referencniDatum,
                zakasnitevMs,
                samoKriticni,
                new StreamObserver<>() {
                    @Override
                    public void onNext(KriticnaPostavkaDogodek dogodek) {
                        try {
                            emitter.send(SseEmitter.event()
                                    .name("kriticna-postavka")
                                    .data(dogodek));
                        } catch (IOException e) {
                            emitter.completeWithError(e);
                        }
                    }

                    @Override
                    public void onError(Throwable t) {
                        emitter.completeWithError(t);
                    }

                    @Override
                    public void onCompleted() {
                        try {
                            emitter.send(SseEmitter.event()
                                    .name("konec")
                                    .data(Map.of("status", "ZAKLJUCENO")));
                            emitter.complete();
                        } catch (IOException ignored) {
                            emitter.complete();
                        }
                    }
                }
        );
        return emitter;
    }
}
