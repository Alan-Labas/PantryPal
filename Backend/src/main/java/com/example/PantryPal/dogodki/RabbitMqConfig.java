package com.example.PantryPal.dogodki;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Konfiguracija AMQP izmenjave (TopicExchange), sporočilnih vrst (Queues) in povezav (Bindings)
 * za RabbitMQ dogodkovno vodilo v aplikaciji PantryPal (Naloga 8).
 */
@Configuration
public class RabbitMqConfig {

    public static final String EXCHANGE_DOGODKI = "pantrypal.dogodki";

    public static final String QUEUE_ZALOGA = "pantrypal.zaloga.dogodki";
    public static final String QUEUE_OPOZORILA = "pantrypal.opozorila.roki";

    public static final String RK_ZALOGA_DODANO = "zaloga.dodano";
    public static final String RK_ZALOGA_POSODOBLJENO = "zaloga.posodobljeno";
    public static final String RK_ZALOGA_IZBRISANO = "zaloga.izbrisano";
    public static final String RK_RECEPT_SHRANJEN = "recept.shranjen";
    public static final String RK_RECEPT_IZBRISAN = "recept.izbrisan";
    public static final String RK_OPOZORILO_KMALU = "opozorilo.kmalu_potece";
    public static final String RK_OPOZORILO_POTEKLO = "opozorilo.poteklo";
    public static final String RK_OPOZORILO_PREGLED = "opozorilo.pregled";
    public static final String RK_OPOMNIK = "zaloga.opomnik";

    @Bean
    public TopicExchange pantryPalExchange() {
        return new TopicExchange(EXCHANGE_DOGODKI, true, false);
    }

    @Bean
    public Queue zalogaDogodkiQueue() {
        return QueueBuilder.durable(QUEUE_ZALOGA).build();
    }

    @Bean
    public Queue opozorilaRokiQueue() {
        return QueueBuilder.durable(QUEUE_OPOZORILA).build();
    }

    @Bean
    public Binding zalogaBinding(Queue zalogaDogodkiQueue, TopicExchange pantryPalExchange) {
        return BindingBuilder.bind(zalogaDogodkiQueue).to(pantryPalExchange).with("zaloga.*");
    }

    @Bean
    public Binding receptBinding(Queue zalogaDogodkiQueue, TopicExchange pantryPalExchange) {
        return BindingBuilder.bind(zalogaDogodkiQueue).to(pantryPalExchange).with("recept.*");
    }

    @Bean
    public Binding opozorilaBinding(Queue opozorilaRokiQueue, TopicExchange pantryPalExchange) {
        return BindingBuilder.bind(opozorilaRokiQueue).to(pantryPalExchange).with("opozorilo.*");
    }
}
