package com.example.PantryPal.db.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "zunanji_viri_status")
public class ZunanjiVirStatusEntity {
    @Id
    @Column(length = 64)
    private String kodaVira;

    @Column(nullable = false)
    private String naziv;

    @Column(nullable = false, length = 64)
    private String tehnologija;

    @Column(length = 500)
    private String urlVira;

    private Instant zadnjaOsvezitev;

    private int intervalMinut;

    private int steviloZapisov;

    @Column(length = 32)
    private String status;

    @Column(length = 1000)
    private String sporocilo;

    public ZunanjiVirStatusEntity() {}

    public ZunanjiVirStatusEntity(String kodaVira, String naziv, String tehnologija, String urlVira,
                                  int intervalMinut, String status, String sporocilo) {
        this.kodaVira = kodaVira;
        this.naziv = naziv;
        this.tehnologija = tehnologija;
        this.urlVira = urlVira;
        this.intervalMinut = intervalMinut;
        this.status = status;
        this.sporocilo = sporocilo;
    }

    public String getKodaVira() { return kodaVira; }
    public void setKodaVira(String kodaVira) { this.kodaVira = kodaVira; }

    public String getNaziv() { return naziv; }
    public void setNaziv(String naziv) { this.naziv = naziv; }

    public String getTehnologija() { return tehnologija; }
    public void setTehnologija(String tehnologija) { this.tehnologija = tehnologija; }

    public String getUrlVira() { return urlVira; }
    public void setUrlVira(String urlVira) { this.urlVira = urlVira; }

    public Instant getZadnjaOsvezitev() { return zadnjaOsvezitev; }
    public void setZadnjaOsvezitev(Instant zadnjaOsvezitev) { this.zadnjaOsvezitev = zadnjaOsvezitev; }

    public int getIntervalMinut() { return intervalMinut; }
    public void setIntervalMinut(int intervalMinut) { this.intervalMinut = intervalMinut; }

    public int getSteviloZapisov() { return steviloZapisov; }
    public void setSteviloZapisov(int steviloZapisov) { this.steviloZapisov = steviloZapisov; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getSporocilo() { return sporocilo; }
    public void setSporocilo(String sporocilo) { this.sporocilo = sporocilo; }
}
