package com.example.PantryPal.dogodki;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class DogodkiRabbitMqTests {

    private final JsonMapper mapper = JsonMapper.builder().build();

    @Test
    void konfiguracijaDefiniraIzmenjavoVrsteInPovezave() {
        RabbitMqConfig cfg = new RabbitMqConfig();
        TopicExchange exchange = cfg.pantryPalExchange();
        Queue qZaloga = cfg.zalogaDogodkiQueue();
        Queue qOpozorila = cfg.opozorilaRokiQueue();

        Binding bZaloga = cfg.zalogaBinding(qZaloga, exchange);
        Binding bRecept = cfg.receptBinding(qZaloga, exchange);
        Binding bOpozorila = cfg.opozorilaBinding(qOpozorila, exchange);

        assertEquals(RabbitMqConfig.EXCHANGE_DOGODKI, exchange.getName());
        assertEquals(RabbitMqConfig.QUEUE_ZALOGA, qZaloga.getName());
        assertEquals(RabbitMqConfig.QUEUE_OPOZORILA, qOpozorila.getName());
        assertEquals("zaloga.*", bZaloga.getRoutingKey());
        assertEquals("recept.*", bRecept.getRoutingKey());
        assertEquals("opozorilo.*", bOpozorila.getRoutingKey());
    }

    @Test
    void poslusalkaZalogeObdelaSporociloInSproziOpozoriloZaKratekRok() throws Exception {
        SseDogodkiHub hub = new SseDogodkiHub();
        List<String> objavljeniKljuci = new ArrayList<>();
        List<DogodekSporocilo> objavljeniDogodki = new ArrayList<>();

        PantryPalEventPublisher stubPublisher = new PantryPalEventPublisher(
                mock(RabbitTemplate.class),
                mock(ConnectionFactory.class),
                true
        ) {
            @Override
            public boolean objaviDogodek(String usmerjevalniKljuc, DogodekSporocilo dogodek) {
                objavljeniKljuci.add(usmerjevalniKljuc);
                objavljeniDogodki.add(dogodek);
                return true;
            }
        };

        PantryPalEventConsumer consumer = new PantryPalEventConsumer(hub, stubPublisher, 3);
        LocalDate kmaluRok = LocalDate.now().plusDays(2);

        DogodekSporocilo vhod = new DogodekSporocilo(
                "evt-1",
                "ZALOGA_DODANA",
                "zaloga",
                "uspeh",
                "Dodano v domačo zalogo",
                "Jogurt (2 kos)",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_ZALOGA_DODANO,
                "Domača zaloga",
                "z-99",
                "Jogurt",
                kmaluRok.toString(),
                Instant.now().toString(),
                null,
                true
        );

        consumer.obdelajDogodekZaloge(mapper.writeValueAsString(vhod));

        assertEquals(1, hub.getSteviloObdelanihZaloga());
        assertEquals(1, hub.pridobiZgodovino().size());
        assertNotNull(hub.pridobiZgodovino().getFirst().casObdelave());
        assertTrue(hub.pridobiZgodovino().getFirst().prekRabbitMq());

        // Preveri koreografijo: samodejno sproženo opozorilo v vrsto pantrypal.opozorila.roki
        assertEquals(1, objavljeniKljuci.size());
        assertEquals(RabbitMqConfig.RK_OPOZORILO_KMALU, objavljeniKljuci.getFirst());
        assertEquals(RabbitMqConfig.QUEUE_OPOZORILA, objavljeniDogodki.getFirst().vrsta());

        // Simuliraj še sprejem tega opozorila v drugem poslušalcu
        consumer.obdelajOpozoriloRoka(mapper.writeValueAsString(objavljeniDogodki.getFirst()));
        assertEquals(1, hub.getSteviloObdelanihOpozoril());
        assertEquals(2, hub.pridobiZgodovino().size());
    }

    @Test
    void poslusalkaNeSproziOpozorilaZaDolgRok() throws Exception {
        SseDogodkiHub hub = new SseDogodkiHub();
        List<String> objavljeniKljuci = new ArrayList<>();

        PantryPalEventPublisher stubPublisher = new PantryPalEventPublisher(
                mock(RabbitTemplate.class),
                mock(ConnectionFactory.class),
                true
        ) {
            @Override
            public boolean objaviDogodek(String usmerjevalniKljuc, DogodekSporocilo dogodek) {
                objavljeniKljuci.add(usmerjevalniKljuc);
                return true;
            }
        };

        PantryPalEventConsumer consumer = new PantryPalEventConsumer(hub, stubPublisher, 3);
        DogodekSporocilo vhod = new DogodekSporocilo(
                "evt-2",
                "ZALOGA_DODANA",
                "zaloga",
                "uspeh",
                "Dodano v domačo zalogo",
                "Testenine (1 kg)",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_ZALOGA_DODANO,
                "Domača zaloga",
                "z-100",
                "Testenine",
                LocalDate.now().plusDays(60).toString(),
                Instant.now().toString(),
                null,
                true
        );

        consumer.obdelajDogodekZaloge(mapper.writeValueAsString(vhod));

        assertEquals(1, hub.getSteviloObdelanihZaloga());
        assertTrue(objavljeniKljuci.isEmpty());
    }

    @Test
    void sseHubPocistiZgodovino() {
        SseDogodkiHub hub = new SseDogodkiHub();
        hub.objaviObdelanDogodek(new DogodekSporocilo(
                "evt-3", "OPOMNIK", "zaloga", "info", "Test", "Opis",
                RabbitMqConfig.QUEUE_ZALOGA, RabbitMqConfig.RK_OPOMNIK, "Obvestila",
                "", null, null, Instant.now().toString(), Instant.now().toString(), true
        ));
        assertEquals(1, hub.pridobiZgodovino().size());
        hub.pocistiZgodovino();
        assertTrue(hub.pridobiZgodovino().isEmpty());
    }
}
