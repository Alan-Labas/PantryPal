package com.example.PantryPal.dogodki;

import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Središče za asinhrono potiskanje obdelanih RabbitMQ dogodkov vsem odprtim spletnim odjemalcem
 * prek Server-Sent Events (SSE) brez potrebe po osveževanju strani.
 */
@Service
public class SseDogodkiHub {

    private static final int MAX_ZGODOVINA = 80;

    private final CopyOnWriteArrayList<SseEmitter> odjemalci = new CopyOnWriteArrayList<>();
    private final Deque<DogodekSporocilo> zgodovina = new ConcurrentLinkedDeque<>();
    private final AtomicLong steviloZaloga = new AtomicLong(0);
    private final AtomicLong steviloOpozorila = new AtomicLong(0);
    private final JsonMapper mapper = JsonMapper.builder().build();

    public SseEmitter narociNaTok() {
        SseEmitter emitter = new SseEmitter(0L);
        odjemalci.add(emitter);

        Runnable odstrani = () -> odjemalci.remove(emitter);
        emitter.onCompletion(odstrani);
        emitter.onTimeout(odstrani);
        emitter.onError(ex -> odstrani.run());

        try {
            String pozdrav = mapper.writeValueAsString(Map.of(
                    "stanje", "POVEZANO",
                    "cas", Instant.now().toString(),
                    "aktivniOdjemalci", odjemalci.size()
            ));
            emitter.send(SseEmitter.event()
                    .name("povezano")
                    .data(pozdrav, MediaType.APPLICATION_JSON));
        } catch (IOException e) {
            odjemalci.remove(emitter);
        }

        return emitter;
    }

    public void objaviObdelanDogodek(DogodekSporocilo dogodek) {
        if (dogodek == null) {
            return;
        }
        zgodovina.addFirst(dogodek);
        while (zgodovina.size() > MAX_ZGODOVINA) {
            zgodovina.pollLast();
        }

        if (RabbitMqConfig.QUEUE_OPOZORILA.equals(dogodek.vrsta())) {
            steviloOpozorila.incrementAndGet();
        } else {
            steviloZaloga.incrementAndGet();
        }

        String json;
        try {
            json = mapper.writeValueAsString(dogodek);
        } catch (Exception e) {
            System.err.println("[SseDogodkiHub] Napaka pri serializaciji dogodka: " + e.getMessage());
            return;
        }

        List<SseEmitter> neveljavni = new ArrayList<>();
        for (SseEmitter emitter : odjemalci) {
            try {
                emitter.send(SseEmitter.event()
                        .id(dogodek.id())
                        .name("dogodek")
                        .data(json, MediaType.APPLICATION_JSON));
            } catch (Exception ex) {
                neveljavni.add(emitter);
            }
        }
        odjemalci.removeAll(neveljavni);
    }

    public List<DogodekSporocilo> pridobiZgodovino() {
        return List.copyOf(zgodovina);
    }

    public void pocistiZgodovino() {
        zgodovina.clear();
        List<SseEmitter> neveljavni = new ArrayList<>();
        for (SseEmitter emitter : odjemalci) {
            try {
                emitter.send(SseEmitter.event()
                        .name("pocisceno")
                        .data("{\"pocisceno\":true}", MediaType.APPLICATION_JSON));
            } catch (Exception ex) {
                neveljavni.add(emitter);
            }
        }
        odjemalci.removeAll(neveljavni);
    }

    public long getSteviloObdelanihZaloga() {
        return steviloZaloga.get();
    }

    public long getSteviloObdelanihOpozoril() {
        return steviloOpozorila.get();
    }

    public int getSteviloAktivnihOdjemalcev() {
        return odjemalci.size();
    }

    @Scheduled(fixedDelay = 25_000L)
    public void posljiUtrip() {
        if (odjemalci.isEmpty()) {
            return;
        }
        List<SseEmitter> neveljavni = new ArrayList<>();
        for (SseEmitter emitter : odjemalci) {
            try {
                emitter.send(SseEmitter.event().comment("keepalive"));
            } catch (Exception ex) {
                neveljavni.add(emitter);
            }
        }
        odjemalci.removeAll(neveljavni);
    }
}
