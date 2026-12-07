package com.example.PantryPal.dogodki;

import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.Connection;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Pošiljatelj (Publisher) dogodkov na RabbitMQ dogodkovno vodilo (TopicExchange: pantrypal.dogodki).
 * Ob uporabniških akcijah asinhrono objavlja JSON sporočila brez blokiranja glavne poslovne logike.
 */
@Service
public class PantryPalEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final ConnectionFactory connectionFactory;
    private final boolean enabled;
    private final JsonMapper mapper = JsonMapper.builder().build();

    public PantryPalEventPublisher(
            RabbitTemplate rabbitTemplate,
            ConnectionFactory connectionFactory,
            @Value("${pantrypal.rabbitmq.enabled:true}") boolean enabled
    ) {
        this.rabbitTemplate = rabbitTemplate;
        this.connectionFactory = connectionFactory;
        this.enabled = enabled;
    }

    public boolean jeOmogocen() {
        return enabled;
    }

    public boolean jeBrokerDosegljiv() {
        if (!enabled) {
            return false;
        }
        try (Connection conn = connectionFactory.createConnection()) {
            return conn.isOpen();
        } catch (Exception e) {
            return false;
        }
    }

    public boolean objaviDogodek(String usmerjevalniKljuc, DogodekSporocilo dogodek) {
        if (!enabled || dogodek == null) {
            return false;
        }
        try {
            String json = mapper.writeValueAsString(dogodek);
            rabbitTemplate.convertAndSend(
                    RabbitMqConfig.EXCHANGE_DOGODKI,
                    usmerjevalniKljuc,
                    json,
                    message -> {
                        MessageProperties props = message.getMessageProperties();
                        props.setContentType(MessageProperties.CONTENT_TYPE_JSON);
                        props.setContentEncoding("UTF-8");
                        props.setHeader("pantrypal-tip", dogodek.tip());
                        props.setHeader("pantrypal-vir", dogodek.virKomponenta());
                        return message;
                    }
            );
            return true;
        } catch (Exception e) {
            System.err.println("[RabbitMQ Publisher] Objava dogodka '" + usmerjevalniKljuc + "' ni uspela: " + e.getMessage());
            return false;
        }
    }

    public boolean objaviZalogaDodana(String zapisId, String imeZivila, double kolicina, String enota, LocalDate rokUporabe) {
        String en = (enota == null || enota.isBlank()) ? "kos" : enota;
        String rokBesedilo = rokUporabe == null ? "brez roka uporabe" : "rok " + rokUporabe;
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "ZALOGA_DODANA",
                "zaloga",
                "uspeh",
                "Dodano v domačo zalogo",
                imeZivila + " (" + oblikujKolicino(kolicina) + " " + en + ", " + rokBesedilo + ")",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_ZALOGA_DODANO,
                "Domača zaloga",
                zapisId,
                imeZivila,
                rokUporabe == null ? null : rokUporabe.toString(),
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(RabbitMqConfig.RK_ZALOGA_DODANO, dogodek);
    }

    public boolean objaviZalogaPosodobljena(String zapisId, String imeZivila, double kolicina, String enota, LocalDate rokUporabe) {
        String en = (enota == null || enota.isBlank()) ? "kos" : enota;
        String rokBesedilo = rokUporabe == null ? "brez roka uporabe" : "rok " + rokUporabe;
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "ZALOGA_POSODOBLJENA",
                "zaloga",
                "info",
                "Zaloga posodobljena",
                imeZivila + " – nova količina: " + oblikujKolicino(kolicina) + " " + en + " (" + rokBesedilo + ")",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_ZALOGA_POSODOBLJENO,
                "Domača zaloga",
                zapisId,
                imeZivila,
                rokUporabe == null ? null : rokUporabe.toString(),
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(RabbitMqConfig.RK_ZALOGA_POSODOBLJENO, dogodek);
    }

    public boolean objaviZalogaIzbrisana(String zapisId, String imeZivila) {
        String naziv = (imeZivila == null || imeZivila.isBlank()) ? ("Zapis " + zapisId) : imeZivila;
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "ZALOGA_IZBRISANA",
                "zaloga",
                "info",
                "Odstranjeno iz zaloge",
                naziv + " je bilo odstranjeno iz domače shrambe.",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_ZALOGA_IZBRISANO,
                "Domača zaloga",
                zapisId,
                naziv,
                null,
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(RabbitMqConfig.RK_ZALOGA_IZBRISANO, dogodek);
    }

    public boolean objaviReceptShranjen(Long receptId, String naslov, String kategorija) {
        String kat = (kategorija == null || kategorija.isBlank()) ? "" : " (" + kategorija + ")";
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "RECEPT_SHRANJEN",
                "recept",
                "uspeh",
                "Shranjen priljubljen recept",
                naslov + kat + " je dodan med tvoje priljubljene recepte.",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_RECEPT_SHRANJEN,
                "Recepti",
                receptId == null ? "" : String.valueOf(receptId),
                naslov,
                null,
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(RabbitMqConfig.RK_RECEPT_SHRANJEN, dogodek);
    }

    public boolean objaviReceptIzbrisan(Long receptId, String naslov) {
        String naziv = (naslov == null || naslov.isBlank()) ? ("Recept #" + receptId) : naslov;
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "RECEPT_IZBRISAN",
                "recept",
                "info",
                "Recept odstranjen",
                naziv + " je bil odstranjen iz seznama priljubljenih receptov.",
                RabbitMqConfig.QUEUE_ZALOGA,
                RabbitMqConfig.RK_RECEPT_IZBRISAN,
                "Recepti",
                receptId == null ? "" : String.valueOf(receptId),
                naziv,
                null,
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(RabbitMqConfig.RK_RECEPT_IZBRISAN, dogodek);
    }

    public boolean objaviOpozoriloRoka(String zapisId, String imeZivila, LocalDate rokUporabe, long dniDoPoteka, String virKomponenta) {
        boolean poteklo = dniDoPoteka < 0;
        String rk = poteklo ? RabbitMqConfig.RK_OPOZORILO_POTEKLO : RabbitMqConfig.RK_OPOZORILO_KMALU;
        String resnost = poteklo ? "nevarnost" : "opozorilo";
        String naslov = poteklo ? "Živilu je potekel rok uporabe" : "Živilu kmalu poteče rok";
        String casOpis;
        if (poteklo) {
            long preteklih = Math.abs(dniDoPoteka);
            casOpis = preteklih == 1 ? "potečen 1 dan" : ("potečen že " + preteklih + " dni");
        } else if (dniDoPoteka == 0) {
            casOpis = "poteče danes";
        } else if (dniDoPoteka == 1) {
            casOpis = "poteče jutri";
        } else {
            casOpis = "poteče čez " + dniDoPoteka + " dni";
        }

        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                poteklo ? "OPOZORILO_POTEKLO" : "OPOZORILO_KMALU_POTECE",
                "opozorilo",
                resnost,
                naslov,
                imeZivila + " (" + casOpis + ", rok " + rokUporabe + ") – priporočena hitra poraba.",
                RabbitMqConfig.QUEUE_OPOZORILA,
                rk,
                virKomponenta,
                zapisId,
                imeZivila,
                rokUporabe.toString(),
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(rk, dogodek);
    }

    public boolean objaviPregledShrambeOk(int pregledanihZivil, int pragDni) {
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "PREGLED_ROKOV_OK",
                "opozorilo",
                "uspeh",
                "Shramba je v dobrem stanju",
                "Pregledanih " + pregledanihZivil + " živil – nobeno ne poteče v naslednjih " + pragDni + " dneh.",
                RabbitMqConfig.QUEUE_OPOZORILA,
                RabbitMqConfig.RK_OPOZORILO_PREGLED,
                "Pregled rokov",
                "",
                null,
                null,
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(RabbitMqConfig.RK_OPOZORILO_PREGLED, dogodek);
    }

    public boolean objaviRocniOpomnik(String naslov, String opis, String kategorija) {
        String kat = ("opozorilo".equals(kategorija) || "recept".equals(kategorija)) ? kategorija : "zaloga";
        String rk = "opozorilo".equals(kat) ? RabbitMqConfig.RK_OPOZORILO_PREGLED : RabbitMqConfig.RK_OPOMNIK;
        String vrsta = "opozorilo".equals(kat) ? RabbitMqConfig.QUEUE_OPOZORILA : RabbitMqConfig.QUEUE_ZALOGA;
        String resnost = "opozorilo".equals(kat) ? "opozorilo" : "info";
        DogodekSporocilo dogodek = new DogodekSporocilo(
                UUID.randomUUID().toString(),
                "OPOMNIK",
                kat,
                resnost,
                naslov.trim(),
                opis.trim(),
                vrsta,
                rk,
                "Obvestila",
                "",
                null,
                null,
                Instant.now().toString(),
                null,
                true
        );
        return objaviDogodek(rk, dogodek);
    }

    private String oblikujKolicino(double kolicina) {
        return Math.floor(kolicina) == kolicina
                ? String.valueOf((long) kolicina)
                : String.valueOf(kolicina);
    }
}
