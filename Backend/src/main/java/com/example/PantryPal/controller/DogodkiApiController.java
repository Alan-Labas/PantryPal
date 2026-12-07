package com.example.PantryPal.controller;

import com.example.PantryPal.db.PantryPalDbService;
import com.example.PantryPal.db.entity.ZalogaEntity;
import com.example.PantryPal.db.entity.ZiviloEntity;
import com.example.PantryPal.dogodki.PantryPalEventPublisher;
import com.example.PantryPal.dogodki.RabbitMqConfig;
import com.example.PantryPal.dogodki.SseDogodkiHub;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * REST + SSE kontroler za Nalogo 8 (Dogodkovno vodilo – RabbitMQ).
 * Omogoča asinhrono naročanje na dogodke v živo (/api/dogodki/tok), vpogled v zgodovino in
 * ročno sprožanje asinhronih pregledov ter opomnikov prek RabbitMQ vrst.
 */
@RestController
@RequestMapping("/api/dogodki")
@CrossOrigin(origins = "*")
public class DogodkiApiController {

    private final SseDogodkiHub sseHub;
    private final PantryPalEventPublisher publisher;
    private final PantryPalDbService dbService;
    private final int privzetiPragDni;

    public DogodkiApiController(
            SseDogodkiHub sseHub,
            PantryPalEventPublisher publisher,
            PantryPalDbService dbService,
            @Value("${pantrypal.rabbitmq.rok-prag-dni:3}") int privzetiPragDni
    ) {
        this.sseHub = sseHub;
        this.publisher = publisher;
        this.dbService = dbService;
        this.privzetiPragDni = Math.max(1, privzetiPragDni);
    }

    public record OpomnikZahteva(
            String naslov,
            String opis,
            String kategorija
    ) {}

    public record PregledRokovZahteva(
            Integer pragDni
    ) {}

    @GetMapping(value = "/tok", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter tokDogodkov() {
        return sseHub.narociNaTok();
    }

    @GetMapping("/zgodovina")
    public ResponseEntity<Map<String, Object>> pridobiZgodovinoInStatus() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", sestaviStatus());
        body.put("dogodki", sseHub.pridobiZgodovino());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> pridobiStatus() {
        return ResponseEntity.ok(sestaviStatus());
    }

    @PostMapping("/preveri-roke")
    public ResponseEntity<?> sproziPregledRokov(@RequestBody(required = false) PregledRokovZahteva req) {
        if (!publisher.jeBrokerDosegljiv()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                    "napaka", "Storitev za obvestila v živo trenutno ni dosegljiva. Preveri, ali teče Docker kontejner RabbitMQ."
            ));
        }

        int prag = (req == null || req.pragDni() == null) ? privzetiPragDni : Math.clamp(req.pragDni(), 1, 30);
        Map<String, String> imenaZivil = dbService.vsaZivila().stream()
                .collect(Collectors.toMap(ZiviloEntity::getId, ZiviloEntity::getIme, (a, b) -> a));

        List<ZalogaEntity> zaloga = dbService.vsaZaloga();
        LocalDate danes = LocalDate.now();
        int objavljenihOpozoril = 0;

        for (ZalogaEntity zapis : zaloga) {
            if (zapis.getRokUporabe() == null) {
                continue;
            }
            long dni = ChronoUnit.DAYS.between(danes, zapis.getRokUporabe());
            if (dni <= prag) {
                String ime = imenaZivil.getOrDefault(zapis.getZiviloId(), zapis.getZiviloId());
                if (publisher.objaviOpozoriloRoka(zapis.getId(), ime, zapis.getRokUporabe(), dni, "Pregled rokov")) {
                    objavljenihOpozoril++;
                }
            }
        }

        if (objavljenihOpozoril == 0) {
            publisher.objaviPregledShrambeOk(zaloga.size(), prag);
        }

        return ResponseEntity.accepted().body(Map.of(
                "sprejeto", true,
                "pregledanihZivil", zaloga.size(),
                "pragDni", prag,
                "objavljenihOpozoril", objavljenihOpozoril
        ));
    }

    @PostMapping("/poslji")
    public ResponseEntity<?> posljiOpomnik(@RequestBody OpomnikZahteva req) {
        if (req == null || req.naslov() == null || req.naslov().isBlank() || req.opis() == null || req.opis().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("napaka", "Naslov in besedilo obvestila sta obvezna."));
        }
        boolean poslano = publisher.objaviRocniOpomnik(req.naslov(), req.opis(), req.kategorija());
        if (!poslano) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                    "napaka", "Pošiljanje obvestila ni uspelo. Preveri, ali teče Docker kontejner RabbitMQ."
            ));
        }
        return ResponseEntity.accepted().body(Map.of("sprejeto", true));
    }

    @DeleteMapping("/zgodovina")
    public ResponseEntity<?> pocistiZgodovino() {
        sseHub.pocistiZgodovino();
        return ResponseEntity.ok(Map.of("pocisceno", true));
    }

    private Map<String, Object> sestaviStatus() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("brokerDosegljiv", publisher.jeBrokerDosegljiv());
        status.put("omogoceno", publisher.jeOmogocen());
        status.put("exchange", RabbitMqConfig.EXCHANGE_DOGODKI);
        status.put("vrste", List.of(RabbitMqConfig.QUEUE_ZALOGA, RabbitMqConfig.QUEUE_OPOZORILA));
        status.put("steviloZaloga", sseHub.getSteviloObdelanihZaloga());
        status.put("steviloOpozoril", sseHub.getSteviloObdelanihOpozoril());
        status.put("aktivniOdjemalci", sseHub.getSteviloAktivnihOdjemalcev());
        status.put("privzetiPragDni", privzetiPragDni);
        return status;
    }
}
