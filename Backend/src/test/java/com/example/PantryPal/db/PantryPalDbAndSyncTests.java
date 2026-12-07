package com.example.PantryPal.db;

import com.example.PantryPal.db.entity.PriljubljenReceptEntity;
import com.example.PantryPal.db.entity.ZalogaEntity;
import com.example.PantryPal.db.entity.ZiviloEntity;
import com.example.PantryPal.sync.AzurnostPodatkovService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class PantryPalDbAndSyncTests {

    @Autowired
    private PantryPalDbService dbService;

    @Autowired
    private AzurnostPodatkovService azurnostService;

    @Test
    void bazaSeSamodejnoNapolniIzXmlInPodpiraPolniCrud() {
        assertFalse(dbService.vsaZivila().isEmpty(), "Živila morajo biti naložena iz XML v H2 bazo.");
        assertFalse(dbService.vseTrgovine().isEmpty(), "Trgovine morajo biti naložene iz XML v H2 bazo.");
        int zacetnoStevilo = dbService.vsaZaloga().size();
        assertTrue(zacetnoStevilo >= 15);

        // CREATE (novo živilo + zapis zaloge)
        ZiviloEntity novoZivilo = dbService.ustvariAliNajdiZivilo(
                "Testni avokado", "Sadje", "kos", "Bio avokado", "3830000000011", 160.0, "A"
        );
        ZalogaEntity ustvarjena = dbService.dodajZalogo(
                novoZivilo.getId(),
                dbService.vseTrgovine().getFirst().getId(),
                3.0,
                LocalDate.of(2026, 11, 1),
                LocalDate.of(2026, 11, 10),
                "Za guacamole"
        );
        assertEquals(zacetnoStevilo + 1, dbService.vsaZaloga().size());
        assertEquals(3.0, ustvarjena.getKolicina());

        // UPDATE
        ZalogaEntity posodobljena = dbService.posodobiZalogo(
                ustvarjena.getId(), null, null, 5.0, null, LocalDate.of(2026, 11, 12), "Posodobljena opomba"
        );
        assertEquals(5.0, posodobljena.getKolicina());
        assertEquals("Posodobljena opomba", posodobljena.getOpomba());

        // DELETE
        dbService.izbrisiZalogo(ustvarjena.getId());
        assertEquals(zacetnoStevilo, dbService.vsaZaloga().size());
    }

    @Test
    void priljubljeniReceptiPodpirajoCrud() {
        PriljubljenReceptEntity nov = new PriljubljenReceptEntity();
        nov.setNaslov("Testna zelenjavna rižota");
        nov.setKategorija("Glavne jedi");
        nov.setVirTip("AI_GEMINI");
        nov.setSestavineTekst("Riž, korenje, oljčno olje");
        nov.setOpombaUporabnika("Dodaj parmezan");
        nov.setOcena(5);

        PriljubljenReceptEntity shranjen = dbService.shraniPriljubljenRecept(nov);
        assertNotNull(shranjen.getId());

        PriljubljenReceptEntity posodobljen = dbService.posodobiPriljubljenRecept(
                shranjen.getId(), "Zelo okusno za kosilo", 4, null
        );
        assertEquals(4, posodobljen.getOcena());
        assertEquals("Zelo okusno za kosilo", posodobljen.getOpombaUporabnika());

        dbService.izbrisiPriljubljenRecept(shranjen.getId());
        assertTrue(dbService.vsiPriljubljeniRecepti().stream().noneMatch(r -> r.getId().equals(shranjen.getId())));
    }

    @Test
    void azurnostPodatkovBeleziVseZunanjeVire() {
        var statusi = azurnostService.pridobiStatuseVirov();
        assertTrue(statusi.size() >= 6, "Pričakovanih vsaj 6 registriranih virov/tehnologij.");
        assertTrue(statusi.stream().anyMatch(s -> s.getKodaVira().equals(AzurnostPodatkovService.VIR_KULINARIKA)));
        assertTrue(statusi.stream().anyMatch(s -> s.getKodaVira().equals(AzurnostPodatkovService.VIR_SURS)));
        assertTrue(statusi.stream().anyMatch(s -> s.getKodaVira().equals(AzurnostPodatkovService.VIR_OPEN_FOOD_FACTS)));
        assertTrue(statusi.stream().anyMatch(s -> s.getKodaVira().equals(AzurnostPodatkovService.VIR_GEMINI)));
        assertTrue(statusi.stream().anyMatch(s -> s.getKodaVira().equals(AzurnostPodatkovService.VIR_GRPC)));
        assertTrue(statusi.stream().anyMatch(s -> s.getKodaVira().equals(AzurnostPodatkovService.VIR_NAMED_PIPE)));
    }
}
