package com.example.PantryPal.controller;

import com.example.PantryPal.db.PantryPalDbService;
import com.example.PantryPal.db.entity.PriljubljenReceptEntity;
import com.example.PantryPal.db.entity.ZalogaEntity;
import com.example.PantryPal.db.entity.ZiviloEntity;
import com.example.PantryPal.pipe.PantryPalPipeClientService;
import com.example.PantryPal.pipe.PipeContracts.PipeOdgovor;
import com.example.PantryPal.pipe.PipeContracts.PipeStatusOdgovor;
import com.example.PantryPal.rest.OpenFoodFactsService;
import com.example.PantryPal.sync.AzurnostPodatkovService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * REST kontroler za Nalogo 6 (MySQL podatkovna baza CRUD, zunanji REST API Open Food Facts,
 * priljubljeni recepti, ažurnost podatkov) in Nalogo 7 (Poimenovane cevi / Named Pipes IPC).
 */
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class Naloga6And7ApiController {

    private final PantryPalDbService dbService;
    private final OpenFoodFactsService openFoodFactsService;
    private final AzurnostPodatkovService azurnostService;
    private final PantryPalPipeClientService pipeClientService;

    public Naloga6And7ApiController(
            PantryPalDbService dbService,
            OpenFoodFactsService openFoodFactsService,
            AzurnostPodatkovService azurnostService,
            PantryPalPipeClientService pipeClientService
    ) {
        this.dbService = dbService;
        this.openFoodFactsService = openFoodFactsService;
        this.azurnostService = azurnostService;
        this.pipeClientService = pipeClientService;
    }

    public record PriljubljenReceptZahteva(
            String naslov,
            String kategorija,
            String virTip,
            String virUrl,
            String porcije,
            String skupniCas,
            String sestavineTekst,
            String opombaUporabnika,
            Integer ocena
    ) {}

    public record DodajPrehranoVZalogoZahteva(
            String koda,
            String ime,
            String znamka,
            String kategorija,
            Double kcalNa100g,
            String nutriScore,
            String trgovinaId,
            Double kolicina,
            String enota,
            String rokUporabe
    ) {}

    public record PipeAnalizaZahteva(
            String referencniDatum,
            Integer steviloOseb,
            Integer pragNujnostiDni,
            Double dnevniProracunEur,
            Integer simulirajZakasnitevMs
    ) {}

    // ==================== NALOGA 6: PRILJUBLJENI RECEPTI (DB CRUD) ====================

    @GetMapping("/priljubljeni-recepti")
    public ResponseEntity<List<PriljubljenReceptEntity>> pridobiPriljubljeneRecepte() {
        return ResponseEntity.ok(dbService.vsiPriljubljeniRecepti());
    }

    @PostMapping("/priljubljeni-recepti")
    public ResponseEntity<?> shraniPriljubljenRecept(@RequestBody PriljubljenReceptZahteva req) {
        try {
            if (req == null || req.naslov() == null || req.naslov().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("napaka", "Naslov recepta je obvezen."));
            }
            PriljubljenReceptEntity ent = new PriljubljenReceptEntity();
            ent.setNaslov(req.naslov().trim());
            ent.setKategorija(req.kategorija());
            ent.setVirTip(req.virTip() == null || req.virTip().isBlank() ? "KULINARIKA" : req.virTip().trim());
            ent.setVirUrl(req.virUrl());
            ent.setPorcije(req.porcije());
            ent.setSkupniCas(req.skupniCas());
            ent.setSestavineTekst(req.sestavineTekst());
            ent.setOpombaUporabnika(req.opombaUporabnika() == null ? "" : req.opombaUporabnika().trim());
            ent.setOcena(req.ocena() == null ? 5 : req.ocena());
            return ResponseEntity.status(HttpStatus.CREATED).body(dbService.shraniPriljubljenRecept(ent));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("napaka", e.getMessage()));
        }
    }

    @PutMapping("/priljubljeni-recepti/{id}")
    public ResponseEntity<?> posodobiPriljubljenRecept(
            @PathVariable Long id,
            @RequestBody PriljubljenReceptZahteva req
    ) {
        try {
            PriljubljenReceptEntity posodobljen = dbService.posodobiPriljubljenRecept(
                    id,
                    req == null ? null : req.opombaUporabnika(),
                    req == null ? null : req.ocena(),
                    req == null ? null : req.naslov()
            );
            return ResponseEntity.ok(posodobljen);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("napaka", e.getMessage()));
        }
    }

    @DeleteMapping("/priljubljeni-recepti/{id}")
    public ResponseEntity<?> izbrisiPriljubljenRecept(@PathVariable Long id) {
        try {
            dbService.izbrisiPriljubljenRecept(id);
            return ResponseEntity.ok(Map.of("izbrisano", true, "id", id));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("napaka", e.getMessage()));
        }
    }

    // ==================== NALOGA 6: OPEN FOOD FACTS REST API v2 ====================

    @GetMapping("/prehrana/kategorija")
    public ResponseEntity<?> prehranaPoKategoriji(
            @RequestParam(defaultValue = "mleko") String kategorija,
            @RequestParam(defaultValue = "false") boolean prisili
    ) {
        try {
            var res = openFoodFactsService.poisciPoKategoriji(kategorija, prisili);
            azurnostService.zabeleziOsvezitev(
                    AzurnostPodatkovService.VIR_OPEN_FOOD_FACTS,
                    openFoodFactsService.pridobiShranjeneIzdelke().size(),
                    res.izPredpomnilnika() ? "PREDPOMNJENO" : "AŽURNO",
                    "Kategorija '" + res.poizvedba() + "' (" + res.izdelki().size() + " izdelkov)."
            );
            return ResponseEntity.ok(res);
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", "Open Food Facts REST API ni dosegljiv: " + e.getMessage()));
        }
    }

    @GetMapping("/prehrana/koda/{ean}")
    public ResponseEntity<?> prehranaPoCrtniKodi(@PathVariable String ean) {
        try {
            var res = openFoodFactsService.poisciPoCrtniKodi(ean);
            azurnostService.zabeleziOsvezitev(
                    AzurnostPodatkovService.VIR_OPEN_FOOD_FACTS,
                    openFoodFactsService.pridobiShranjeneIzdelke().size(),
                    "AŽURNO",
                    "Uspešno poiskan izdelek po EAN kodi " + ean + "."
            );
            return ResponseEntity.ok(res);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("napaka", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("napaka", "Open Food Facts REST API napaka: " + e.getMessage()));
        }
    }

    @GetMapping("/prehrana/shranjeni")
    public ResponseEntity<?> shranjeniPrehranskiIzdelki() {
        return ResponseEntity.ok(Map.of(
                "kategorije", OpenFoodFactsService.KATEGORIJE_SL_V_EN.keySet().stream().sorted().toList(),
                "izdelki", openFoodFactsService.pridobiShranjeneIzdelke()
        ));
    }

    @PostMapping("/prehrana/dodaj-v-zalogo")
    public ResponseEntity<?> dodajPrehranskiIzdelekVZalogo(@RequestBody DodajPrehranoVZalogoZahteva req) {
        try {
            if (req == null || req.ime() == null || req.ime().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("napaka", "Ime izdelka je obvezno."));
            }
            String opis = (req.znamka() != null && !req.znamka().isBlank())
                    ? "Open Food Facts (" + req.znamka() + ")"
                    : "Dodano prek Open Food Facts REST API";
            ZiviloEntity zivilo = dbService.ustvariAliNajdiZivilo(
                    req.ime(),
                    (req.kategorija() == null || req.kategorija().isBlank()) ? "Ostalo" : req.kategorija(),
                    (req.enota() == null || req.enota().isBlank()) ? "kos" : req.enota(),
                    opis,
                    req.koda(),
                    req.kcalNa100g(),
                    req.nutriScore()
            );
            LocalDate rok = (req.rokUporabe() == null || req.rokUporabe().isBlank())
                    ? LocalDate.now().plusDays(14)
                    : LocalDate.parse(req.rokUporabe().trim());
            double kolicina = (req.kolicina() == null || req.kolicina() <= 0) ? 1.0 : req.kolicina();
            ZalogaEntity zaloga = dbService.dodajZalogo(
                    zivilo.getId(),
                    req.trgovinaId(),
                    kolicina,
                    LocalDate.now(),
                    rok,
                    "Dodano iz Open Food Facts (EAN: " + (req.koda() == null ? "-" : req.koda()) + ")"
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "zivilo", zivilo,
                    "zaloga", zaloga
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("napaka", "Dodajanje v zalogo ni uspelo: " + e.getMessage()));
        }
    }

    // ==================== NALOGA 6: AŽURNOST ZUNANJIH VIROV ====================

    @GetMapping("/viri/status")
    public ResponseEntity<?> statusZunanjihVirov() {
        return ResponseEntity.ok(azurnostService.pridobiStatuseVirov());
    }

    @PostMapping("/viri/osvezi")
    public ResponseEntity<?> osveziVseZunanjeVire() {
        return ResponseEntity.ok(azurnostService.osveziVseVire(true));
    }

    // ==================== NALOGA 7: POIMENOVANE CEVI (NAMED PIPES) ====================

    @GetMapping("/pipe/status")
    public ResponseEntity<PipeStatusOdgovor> pipeStatus() {
        PipeStatusOdgovor status = pipeClientService.pridobiStatus();
        azurnostService.zabeleziOsvezitev(
                AzurnostPodatkovService.VIR_NAMED_PIPE,
                status.streznikAktiven() ? 1 : 0,
                status.streznikAktiven() ? "AKTIVNO" : "NEDOSTOPNO",
                status.sporocilo()
        );
        return ResponseEntity.ok(status);
    }

    @PostMapping("/pipe/start")
    public ResponseEntity<PipeStatusOdgovor> pipeStart() {
        PipeStatusOdgovor status = pipeClientService.zazeniStrezniskiProces();
        azurnostService.zabeleziOsvezitev(
                AzurnostPodatkovService.VIR_NAMED_PIPE,
                status.streznikAktiven() ? 1 : 0,
                status.streznikAktiven() ? "AKTIVNO" : "NEDOSTOPNO",
                status.sporocilo()
        );
        return ResponseEntity.ok(status);
    }

    @PostMapping("/pipe/stop")
    public ResponseEntity<PipeStatusOdgovor> pipeStop() {
        PipeStatusOdgovor status = pipeClientService.ustaviStrezniskiProces();
        azurnostService.zabeleziOsvezitev(
                AzurnostPodatkovService.VIR_NAMED_PIPE,
                0,
                "USTAVLJENO",
                status.sporocilo()
        );
        return ResponseEntity.ok(status);
    }

    @PostMapping("/pipe/analiza")
    public ResponseEntity<PipeOdgovor> pipeAnaliza(@RequestBody(required = false) PipeAnalizaZahteva req) {
        String refDatum = (req == null || req.referencniDatum() == null) ? "2026-10-27" : req.referencniDatum();
        int oseb = (req == null || req.steviloOseb() == null) ? 2 : req.steviloOseb();
        int prag = (req == null || req.pragNujnostiDni() == null) ? 7 : req.pragNujnostiDni();
        double proracun = (req == null || req.dnevniProracunEur() == null) ? 15.0 : req.dnevniProracunEur();
        int zakasnitev = (req == null || req.simulirajZakasnitevMs() == null) ? 0 : req.simulirajZakasnitevMs();

        PipeOdgovor odgovor = pipeClientService.izvediAnalizoPrekCevi(refDatum, oseb, prag, proracun, zakasnitev);
        azurnostService.zabeleziOsvezitev(
                AzurnostPodatkovService.VIR_NAMED_PIPE,
                odgovor.prioritetniNacrtPorabe() == null ? 0 : odgovor.prioritetniNacrtPorabe().size(),
                odgovor.uspeh() ? "AŽURNO" : odgovor.stanje(),
                odgovor.sporocilo()
        );
        return ResponseEntity.ok(odgovor);
    }
}
