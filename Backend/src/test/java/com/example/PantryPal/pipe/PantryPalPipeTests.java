package com.example.PantryPal.pipe;

import com.example.PantryPal.pipe.PipeContracts.PipeOdgovor;
import com.example.PantryPal.pipe.PipeContracts.PipeStatusOdgovor;
import com.example.PantryPal.service.XmlService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class PantryPalPipeTests {

    @Test
    void komunikacijaMedDvemaProcesomaPrekPoimenovanihCeviInOdpornost(@TempDir Path tempDir) {
        PantryPalPipeClientService client = new PantryPalPipeClientService(
                new XmlService(), tempDir, false, 1500L
        );

        try {
            // 1. Primer, ko strežniški proces še NI zagnan – aplikacija ne sme zamrzniti
            PipeOdgovor brezStreznika = client.izvediAnalizoPrekCevi("2026-10-27", 2, 7, 15.0, 0);
            assertFalse(brezStreznika.uspeh());
            assertEquals("STREZNIK_NI_DOSTOPEN", brezStreznika.stanje());

            // 2. Zagon pravega ločenega OS procesa (drugi JVM z drugim PID)
            PipeStatusOdgovor status = client.zazeniStrezniskiProces();
            assertTrue(status.streznikAktiven(), "Ločeni strežniški proces mora biti aktiven: " + status.sporocilo());
            assertNotNull(status.streznikPid());
            assertNotEquals(status.odjemalecPid(), status.streznikPid(),
                    "Odjemalec in strežnik morata biti dva ločena OS procesa z različnima PID-oma.");
            assertTrue(status.cevZahtevaObstaja());
            assertTrue(status.cevOdgovorObstaja());

            // 3. Pošiljanje bogate domenske zahteve in sprejem analize prek poimenovanih cevi
            PipeOdgovor odg = client.izvediAnalizoPrekCevi("2026-10-27", 3, 10, 20.0, 0);
            assertTrue(odg.uspeh(), "Analiza prek poimenovane cevi mora uspeti: " + odg.sporocilo());
            assertEquals("USPEŠNO", odg.stanje());
            assertNotEquals(odg.odjemalecPid(), odg.streznikPid());
            assertTrue(odg.skupnaOcenjenaVrednostZalogeEur() > 0);
            assertFalse(odg.prioritetniNacrtPorabe().isEmpty());
            assertFalse(odg.analizaPoKategorijah().isEmpty());
            assertNotNull(odg.surovaZahtevaJson());
            assertNotNull(odg.suroviOdgovorJson());

            // 4. Test časovne omejitve (timeout), ko strežniški proces predolgo obdeluje
            PipeOdgovor timeoutOdg = client.izvediAnalizoPrekCevi("2026-10-27", 2, 7, 15.0, 3500);
            assertFalse(timeoutOdg.uspeh());
            assertEquals("CASOVNA_OMEJITEV", timeoutOdg.stanje());
        } finally {
            client.zapri();
        }
    }
}
