package com.example.PantryPal.pipe;

import com.example.PantryPal.pipe.PipeContracts.*;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Scanner;

/**
 * Konzolni vmesnik za Nalogo 7: Poimenovane cevi (Named Pipes IPC med dvema procesoma).
 */
@Service
public class PipeKonzola {
    private final PantryPalPipeClientService pipeClient;

    public PipeKonzola(PantryPalPipeClientService pipeClient) {
        this.pipeClient = pipeClient;
    }

    public void zagon(Scanner sc) {
        while (true) {
            PipeStatusOdgovor status = pipeClient.pridobiStatus();
            System.out.printf("""

                    --- Poimenovane cevi / Named Pipes IPC (naloga 7) ---
                    Status: %s | Odjemalec PID: %d | Strežnik PID: %s
                    Cev zahteve:  %s
                    Cev odgovora: %s
                    1 – Pošlji zalogo v analizo prek poimenovane cevi (tveganje + nakupovalni seznam)
                    2 – Zaženi ločen strežniški proces
                    3 – Ustavi ločen strežniški proces (testiranje odpornosti)
                    0 – Nazaj v glavni meni
                    """,
                    status.stanje(),
                    status.odjemalecPid(),
                    status.streznikPid() == null ? "NI ZAGNAN" : status.streznikPid(),
                    status.potCeviZahteva(),
                    status.potCeviOdgovor()
            );
            System.out.print("Izberi možnost: ");
            if (!sc.hasNextLine()) return;
            String izbira = sc.nextLine().trim();

            switch (izbira) {
                case "0" -> { return; }
                case "1" -> {
                    System.out.print("Referenčni datum (Enter za 2026-10-27): ");
                    if (!sc.hasNextLine()) return;
                    String datum = sc.nextLine().trim();
                    if (datum.isEmpty()) datum = "2026-10-27";

                    PipeOdgovor odg = pipeClient.izvediAnalizoPrekCevi(datum, 2, 7, 15.0, 0);
                    System.out.println("\n[" + odg.stanje() + "] " + odg.sporocilo());
                    if (odg.uspeh()) {
                        System.out.printf(Locale.ROOT,
                                "  Odjemalec PID: %d -> Strežnik PID: %d (%d ms)%n"
                                        + "  Indeks tveganja zavrženja: %d/100 (%s)%n"
                                        + "  Ogrožena vrednost hrane: %.2f EUR / %.2f EUR%n",
                                odg.odjemalecPid(), odg.streznikPid(), odg.casObdelaveMs(),
                                odg.indeksTveganjaZavrzenja(), odg.stopnjaTveganja(),
                                odg.ocenjenaVrednostOgrozeneHraneEur(), odg.skupnaOcenjenaVrednostZalogeEur());
                        System.out.println("  Prioritetni ukrepi (" + odg.prioritetniNacrtPorabe().size() + "):");
                        for (PrioritetnoDejanje d : odg.prioritetniNacrtPorabe()) {
                            System.out.printf("    - [%-8s] %-16s (%s) -> %s%n",
                                    d.stopnjaNujnosti(), d.imeZivila(), d.rokUporabe(), d.ukrep());
                        }
                        System.out.println("  Predlagani nakupovalni seznam (" + odg.predlaganiNakupovalniSeznam().size() + "):");
                        for (NakupovalnaPostavka n : odg.predlaganiNakupovalniSeznam()) {
                            System.out.printf(Locale.ROOT, "    - [%-7s] %-24s | %s | ~%.2f EUR (%s)%n",
                                    n.prioriteta(), n.predlogArtikla(), n.priporocenaKolicina(),
                                    n.ocenjenaCenaEur(), n.razlog());
                        }
                    }
                }
                case "2" -> {
                    PipeStatusOdgovor st = pipeClient.zazeniStrezniskiProces();
                    System.out.println(st.sporocilo());
                }
                case "3" -> {
                    PipeStatusOdgovor st = pipeClient.ustaviStrezniskiProces();
                    System.out.println(st.sporocilo());
                }
                default -> System.out.println("Izberi 0, 1, 2 ali 3.");
            }
        }
    }
}
