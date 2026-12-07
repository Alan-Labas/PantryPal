package com.example.PantryPal.dogodki;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Poslušalec (Consumer) sporočil iz obeh RabbitMQ vrst:
 * 1) pantrypal.zaloga.dogodki -> obdela dogodke zaloge/receptov, jih pošlje odjemalcem prek SSE
 *    in pri dodajanju/posodobitvi živila z bližnjim rokom uporabe asinhrono sproži še opozorilo v drugo vrsto!
 * 2) pantrypal.opozorila.roki -> obdela opozorila o rokih uporabe in jih takoj potisne odjemalcem.
 */
@Service
public class PantryPalEventConsumer {

    private final SseDogodkiHub sseHub;
    private final PantryPalEventPublisher publisher;
    private final int rokPragDni;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public PantryPalEventConsumer(
            SseDogodkiHub sseHub,
            PantryPalEventPublisher publisher,
            @Value("${pantrypal.rabbitmq.rok-prag-dni:3}") int rokPragDni
    ) {
        this.sseHub = sseHub;
        this.publisher = publisher;
        this.rokPragDni = Math.max(1, rokPragDni);
    }

    @RabbitListener(queues = RabbitMqConfig.QUEUE_ZALOGA)
    public void obdelajDogodekZaloge(String payloadJson) {
        try {
            DogodekSporocilo prejet = mapper.readValue(payloadJson, DogodekSporocilo.class);
            DogodekSporocilo obdelan = prejet.zObdelavo(
                    RabbitMqConfig.QUEUE_ZALOGA,
                    Instant.now().toString(),
                    true
            );
            sseHub.objaviObdelanDogodek(obdelan);

            // Dogodkovna koreografija: ob dodajanju/posodobitvi živila asinhrono preverimo rok uporabe
            if (("ZALOGA_DODANA".equals(obdelan.tip()) || "ZALOGA_POSODOBLJENA".equals(obdelan.tip()))
                    && obdelan.rokUporabe() != null
                    && !obdelan.rokUporabe().isBlank()) {
                LocalDate rok = LocalDate.parse(obdelan.rokUporabe());
                long dni = ChronoUnit.DAYS.between(LocalDate.now(), rok);
                if (dni <= rokPragDni) {
                    String ime = (obdelan.imeZivila() == null || obdelan.imeZivila().isBlank())
                            ? "Živilo"
                            : obdelan.imeZivila();
                    publisher.objaviOpozoriloRoka(
                            obdelan.povezanId(),
                            ime,
                            rok,
                            dni,
                            "Samodejni nadzor rokov"
                    );
                }
            }
        } catch (Exception e) {
            System.err.println("[RabbitMQ Consumer - Zaloga] Napaka pri obdelavi sporočila: " + e.getMessage());
        }
    }

    @RabbitListener(queues = RabbitMqConfig.QUEUE_OPOZORILA)
    public void obdelajOpozoriloRoka(String payloadJson) {
        try {
            DogodekSporocilo prejet = mapper.readValue(payloadJson, DogodekSporocilo.class);
            DogodekSporocilo obdelan = prejet.zObdelavo(
                    RabbitMqConfig.QUEUE_OPOZORILA,
                    Instant.now().toString(),
                    true
            );
            sseHub.objaviObdelanDogodek(obdelan);
        } catch (Exception e) {
            System.err.println("[RabbitMQ Consumer - Opozorila] Napaka pri obdelavi sporočila: " + e.getMessage());
        }
    }
}
