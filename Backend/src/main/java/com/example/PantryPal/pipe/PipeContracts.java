package com.example.PantryPal.pipe;

import java.util.List;

/**
 * Domenski podatkovni modeli za medprocesno komunikacijo prek poimenovanih cevi (Naloga 7).
 */
public final class PipeContracts {
    private PipeContracts() {}

    public record PipePostavka(
            String id,
            String imeZivila,
            String kategorija,
            double kolicina,
            String enota,
            String trgovina,
            String datumNakupa,
            String rokUporabe
    ) {}

    public record PipeZahteva(
            String zahtevaId,
            long odjemalecPid,
            String casZahteve,
            String referencniDatum,
            int steviloOseb,
            int pragNujnostiDni,
            double dnevniProracunEur,
            int simulirajZakasnitevMs,
            List<PipePostavka> zaloga
    ) {}

    public record PrioritetnoDejanje(
            String zapisId,
            String imeZivila,
            String kategorija,
            double kolicina,
            String enota,
            String rokUporabe,
            int dniDoPoteka,
            String stopnjaNujnosti,
            String priporocenObrok,
            String ukrep,
            double ocenjenaVrednostEur
    ) {}

    public record NakupovalnaPostavka(
            String predlogArtikla,
            String kategorija,
            String priporocenaKolicina,
            String razlog,
            double ocenjenaCenaEur,
            String prioriteta
    ) {}

    public record AnalizaKategorije(
            String kategorija,
            int steviloZapisov,
            int kriticnihZapisov,
            int poteklihZapisov,
            double ocenjenaVrednostEur,
            String ocenaStanja
    ) {}

    public record PipeOdgovor(
            boolean uspeh,
            String stanje,
            String sporocilo,
            String zahtevaId,
            long odjemalecPid,
            long streznikPid,
            long casObdelaveMs,
            int steviloPoskusov,
            String potCeviZahteva,
            String potCeviOdgovor,
            int indeksTveganjaZavrzenja,
            String stopnjaTveganja,
            double ocenjenaVrednostOgrozeneHraneEur,
            double skupnaOcenjenaVrednostZalogeEur,
            int steviloPoteklih,
            int steviloNujnih,
            List<PrioritetnoDejanje> prioritetniNacrtPorabe,
            List<NakupovalnaPostavka> predlaganiNakupovalniSeznam,
            List<AnalizaKategorije> analizaPoKategorijah,
            String surovaZahtevaJson,
            String suroviOdgovorJson
    ) {}

    public record PipeStatusOdgovor(
            boolean streznikAktiven,
            long odjemalecPid,
            Long streznikPid,
            String potCeviZahteva,
            String potCeviOdgovor,
            boolean cevZahtevaObstaja,
            boolean cevOdgovorObstaja,
            String operacijskiSistem,
            String stanje,
            String sporocilo
    ) {}
}
