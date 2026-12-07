package com.example.PantryPal.dogodki;

/**
 * Podatkovni model (DTO) za asinhroni dogodek, ki potuje prek RabbitMQ dogodkovnega vodila
 * in se po obdelavi v poslušalcu v realnem času potisne uporabniku prek SSE toka.
 */
public record DogodekSporocilo(
        String id,
        String tip,
        String kategorija,
        String resnost,
        String naslov,
        String opis,
        String vrsta,
        String usmerjevalniKljuc,
        String virKomponenta,
        String povezanId,
        String imeZivila,
        String rokUporabe,
        String casNastanka,
        String casObdelave,
        boolean prekRabbitMq
) {
    public DogodekSporocilo zObdelavo(String vrstaObdelave, String casObdelaveIso, boolean dostavljenoPrekRabbitMq) {
        return new DogodekSporocilo(
                id,
                tip,
                kategorija,
                resnost,
                naslov,
                opis,
                vrstaObdelave,
                usmerjevalniKljuc,
                virKomponenta,
                povezanId,
                imeZivila,
                rokUporabe,
                casNastanka,
                casObdelaveIso,
                dostavljenoPrekRabbitMq
        );
    }
}
