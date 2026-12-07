package com.example.PantryPal.db.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "zaloga")
public class ZalogaEntity {
    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, length = 64)
    private String ziviloId;

    @Column(nullable = false, length = 64)
    private String trgovinaId;

    @Column(nullable = false)
    private Double kolicina;

    private LocalDate datumNakupa;

    private LocalDate rokUporabe;

    @Column(length = 500)
    private String opomba;

    private Instant zadnjaPosodobitev;

    public ZalogaEntity() {}

    public ZalogaEntity(String id, String ziviloId, String trgovinaId, Double kolicina,
                        LocalDate datumNakupa, LocalDate rokUporabe, String opomba) {
        this.id = id;
        this.ziviloId = ziviloId;
        this.trgovinaId = trgovinaId;
        this.kolicina = kolicina;
        this.datumNakupa = datumNakupa;
        this.rokUporabe = rokUporabe;
        this.opomba = opomba;
        this.zadnjaPosodobitev = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getZiviloId() { return ziviloId; }
    public void setZiviloId(String ziviloId) { this.ziviloId = ziviloId; }

    public String getTrgovinaId() { return trgovinaId; }
    public void setTrgovinaId(String trgovinaId) { this.trgovinaId = trgovinaId; }

    public Double getKolicina() { return kolicina; }
    public void setKolicina(Double kolicina) { this.kolicina = kolicina; }

    public LocalDate getDatumNakupa() { return datumNakupa; }
    public void setDatumNakupa(LocalDate datumNakupa) { this.datumNakupa = datumNakupa; }

    public LocalDate getRokUporabe() { return rokUporabe; }
    public void setRokUporabe(LocalDate rokUporabe) { this.rokUporabe = rokUporabe; }

    public String getOpomba() { return opomba; }
    public void setOpomba(String opomba) { this.opomba = opomba; }

    public Instant getZadnjaPosodobitev() { return zadnjaPosodobitev; }
    public void setZadnjaPosodobitev(Instant zadnjaPosodobitev) { this.zadnjaPosodobitev = zadnjaPosodobitev; }
}
