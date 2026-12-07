package com.example.PantryPal.sync;

import com.example.PantryPal.db.entity.ZunanjiVirStatusEntity;
import com.example.PantryPal.db.repository.ZunanjiVirStatusRepository;
import com.example.PantryPal.grpc.PantryPalGrpcServerService;
import com.example.PantryPal.llm.GeminiService;
import com.example.PantryPal.odprtipodatki.OdpadnaHranaService;
import com.example.PantryPal.rest.OpenFoodFactsService;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

/**
 * Storitev za zagotavljanje ažurnosti podatkov iz vseh zunanjih virov (Naloga 6).
 * Periodično (@Scheduled) in na uporabniško zahtevo osvežuje zunanje vire ter v MySQL bazi
 * hrani metapodatke o zadnji sinhronizaciji, uporabljeni tehnologiji in stanju posameznega vira.
 */
@Service
public class AzurnostPodatkovService {
    public static final String VIR_KULINARIKA = "kulinarika_scraper";
    public static final String VIR_SURS = "surs_pcaxis";
    public static final String VIR_OPEN_FOOD_FACTS = "open_food_facts_rest";
    public static final String VIR_GEMINI = "google_gemini_llm";
    public static final String VIR_GRPC = "pantrypal_grpc";
    public static final String VIR_NAMED_PIPE = "pantrypal_named_pipe";

    private final ZunanjiVirStatusRepository statusRepository;
    private final OdpadnaHranaService odpadnaHranaService;
    private final OpenFoodFactsService openFoodFactsService;
    private final GeminiService geminiService;
    private final PantryPalGrpcServerService grpcServerService;
    private final boolean syncEnabled;
    private final int intervalMinut;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public AzurnostPodatkovService(
            ZunanjiVirStatusRepository statusRepository,
            OdpadnaHranaService odpadnaHranaService,
            OpenFoodFactsService openFoodFactsService,
            GeminiService geminiService,
            PantryPalGrpcServerService grpcServerService,
            @Value("${pantrypal.sync.enabled:true}") boolean syncEnabled,
            @Value("${pantrypal.sync.interval-ms:3600000}") long intervalMs
    ) {
        this.statusRepository = statusRepository;
        this.odpadnaHranaService = odpadnaHranaService;
        this.openFoodFactsService = openFoodFactsService;
        this.geminiService = geminiService;
        this.grpcServerService = grpcServerService;
        this.syncEnabled = syncEnabled;
        this.intervalMinut = Math.max(1, (int) (intervalMs / 60_000L));
    }

    @PostConstruct
    public void inicializirajStatuseVirov() {
        zagotoviZapis(VIR_KULINARIKA, "Kulinarika.net (Recepti)", "Web Scraping (Jsoup HTML)",
                "https://www.kulinarika.net/recepti/", 360, "PRIPRAVLJENO",
                "Lokalna zbirka receptov pripravljena (osvežitev na zahtevo ali po urniku).");
        zagotoviZapis(VIR_SURS, "SURS / OPSI Odpadna hrana", "PCAXIS (.px)",
                OdpadnaHranaService.PX_URL, intervalMinut, "PRIPRAVLJENO",
                "Dinamični prenos PC-Axis statistične tabele 2780705S.PX.");
        zagotoviZapis(VIR_OPEN_FOOD_FACTS, "Open Food Facts (Hranilne vrednosti)", "REST API v2 (JSON)",
                OpenFoodFactsService.API_BASE, intervalMinut, "PRIPRAVLJENO",
                "Javni REST API za iskanje hranilnih vrednosti, Nutri-Score in EAN kod.");
        zagotoviZapis(VIR_GEMINI, "Google Gemini AI Asistent", "LLM API (HTTPS JSON)",
                "https://generativelanguage.googleapis.com/v1beta/models/" + geminiService.pridobiModel(),
                0, geminiService.imaApiKljuc() ? "AKTIVNO" : "MANJKA_KLJUC",
                geminiService.imaApiKljuc()
                        ? "Dinamično generiranje predlogov receptov ob uporabniškem povpraševanju."
                        : "Nastavi GEMINI_API_KEY za dinamične AI predloge.");
        zagotoviZapis(VIR_GRPC, "PantryPal gRPC strežnik", "gRPC + Protocol Buffers",
                "grpc://localhost:" + grpcServerService.pridobiPort(),
                0, "AKTIVNO",
                "1 storitev, 4 RPC metode (3× Unary + 1× Server-Side Streaming v živo).");
        zagotoviZapis(VIR_NAMED_PIPE, "Analizator tveganja (Poimenovane cevi)", "Named Pipes (IPC)",
                "/tmp/pantrypal_req.pipe <-> /tmp/pantrypal_res.pipe",
                0, "PRIPRAVLJENO",
                "Medprocesna komunikacija med zaledjem in ločenim strežniškim procesom.");

        prestejLokalneRecepte();
    }

    private void zagotoviZapis(String koda, String naziv, String teh, String url, int interval, String status, String msg) {
        if (!statusRepository.existsById(koda)) {
            statusRepository.save(new ZunanjiVirStatusEntity(koda, naziv, teh, url, interval, status, msg));
        }
    }

    private void prestejLokalneRecepte() {
        try {
            Path pot = Path.of("data", "recepti", "recepti.json");
            if (!Files.exists(pot)) pot = Path.of("Backend", "data", "recepti", "recepti.json");
            if (Files.exists(pot)) {
                JsonNode arr = mapper.readTree(pot.toFile());
                int st = arr.isArray() ? arr.size() : 0;
                Instant cas = Files.getLastModifiedTime(pot).toInstant();
                statusRepository.findById(VIR_KULINARIKA).ifPresent(e -> {
                    e.setSteviloZapisov(st);
                    if (e.getZadnjaOsvezitev() == null) e.setZadnjaOsvezitev(cas);
                    e.setStatus(st > 0 ? "AŽURNO" : "PRIPRAVLJENO");
                    statusRepository.save(e);
                });
            }
        } catch (Exception ignored) {}
    }

    /**
     * Periodično osveževanje zunanjih virov v ozadju za zagotavljanje ažurnosti (Naloga 6).
     */
    @Scheduled(
            fixedDelayString = "${pantrypal.sync.interval-ms:3600000}",
            initialDelayString = "${pantrypal.sync.initial-delay-ms:10000}"
    )
    public void nacrtovanaOsvezitevVirov() {
        if (!syncEnabled) return;
        osveziVseVire(false);
    }

    public List<ZunanjiVirStatusEntity> osveziVseVire(boolean prisili) {
        // 1. Osveži SURS PCAXIS
        try {
            var surs = odpadnaHranaService.pridobi(null, null, null, null);
            zabeleziOsvezitev(
                    VIR_SURS,
                    surs.podatki().size(),
                    surs.lokalnaKopija() ? "PREDPOMNJENO" : "AŽURNO",
                    surs.lokalnaKopija()
                            ? "Uporabljena lokalna kopija 2780705S.px (SURS začasno nedosegljiv)."
                            : "Uspešno prenesena sveža PC-Axis tabela SURS (" + surs.vsaLeta().size() + " let)."
            );
        } catch (Exception e) {
            zabeleziOsvezitev(VIR_SURS, 0, "NAPAKA", "Osvežitev SURS ni uspela: " + e.getMessage());
        }

        // 2. Osveži Open Food Facts REST API (osnovna kategorija mleko)
        try {
            var off = openFoodFactsService.poisciPoKategoriji("mleko", prisili);
            zabeleziOsvezitev(
                    VIR_OPEN_FOOD_FACTS,
                    openFoodFactsService.pridobiShranjeneIzdelke().size(),
                    off.izPredpomnilnika() ? "PREDPOMNJENO" : "AŽURNO",
                    off.izPredpomnilnika()
                            ? "Podatki v MySQL bazi so še znotraj 60-minutnega intervala ažurnosti."
                            : "Uspešno pridobljenih " + off.izdelki().size() + " svežih izdelkov prek Open Food Facts REST API."
            );
        } catch (Exception e) {
            zabeleziOsvezitev(VIR_OPEN_FOOD_FACTS, openFoodFactsService.pridobiShranjeneIzdelke().size(),
                    "NAPAKA", "Open Food Facts REST API napaka: " + e.getMessage());
        }

        // 3. Posodobi stanje Kulinarika scraperja, gRPC in Gemini
        prestejLokalneRecepte();
        zabeleziOsvezitev(
                VIR_GRPC,
                4,
                "AKTIVNO",
                "gRPC strežnik aktiven na vratih " + grpcServerService.pridobiPort() + " (4 RPC metode)."
        );
        zabeleziOsvezitev(
                VIR_GEMINI,
                1,
                geminiService.imaApiKljuc() ? "AKTIVNO" : "MANJKA_KLJUC",
                "Model " + geminiService.pridobiModel() + " pripravljen za dinamične pozive."
        );

        return pridobiStatuseVirov();
    }

    public void zabeleziOsvezitev(String kodaVira, int steviloZapisov, String status, String sporocilo) {
        statusRepository.findById(kodaVira).ifPresent(e -> {
            e.setZadnjaOsvezitev(Instant.now());
            if (steviloZapisov >= 0) e.setSteviloZapisov(steviloZapisov);
            e.setStatus(status);
            e.setSporocilo(sporocilo);
            statusRepository.save(e);
        });
    }

    public List<ZunanjiVirStatusEntity> pridobiStatuseVirov() {
        return statusRepository.findAll().stream()
                .sorted(Comparator.comparing(ZunanjiVirStatusEntity::getKodaVira))
                .toList();
    }
}
