package com.example.PantryPal.db.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "prehranski_izdelki")
public class PrehranskiIzdelekEntity {
    @Id
    @Column(length = 64)
    private String koda;

    @Column(nullable = false)
    private String ime;

    private String znamka;

    private String kategorija;

    @Column(length = 16)
    private String nutriScore;

    private Double kcalNa100g;

    private Double beljakovineG;

    private Double ogljikoviHidratiG;

    private Double mascobeG;

    @Column(length = 500)
    private String slikaUrl;

    @Column(length = 128)
    private String kolicinaPakiranja;

    private Instant pridobljenoOb;

    public PrehranskiIzdelekEntity() {}

    public String getKoda() { return koda; }
    public void setKoda(String koda) { this.koda = koda; }

    public String getIme() { return ime; }
    public void setIme(String ime) { this.ime = ime; }

    public String getZnamka() { return znamka; }
    public void setZnamka(String znamka) { this.znamka = znamka; }

    public String getKategorija() { return kategorija; }
    public void setKategorija(String kategorija) { this.kategorija = kategorija; }

    public String getNutriScore() { return nutriScore; }
    public void setNutriScore(String nutriScore) { this.nutriScore = nutriScore; }

    public Double getKcalNa100g() { return kcalNa100g; }
    public void setKcalNa100g(Double kcalNa100g) { this.kcalNa100g = kcalNa100g; }

    public Double getBeljakovineG() { return beljakovineG; }
    public void setBeljakovineG(Double beljakovineG) { this.beljakovineG = beljakovineG; }

    public Double getOgljikoviHidratiG() { return ogljikoviHidratiG; }
    public void setOgljikoviHidratiG(Double ogljikoviHidratiG) { this.ogljikoviHidratiG = ogljikoviHidratiG; }

    public Double getMascobeG() { return mascobeG; }
    public void setMascobeG(Double mascobeG) { this.mascobeG = mascobeG; }

    public String getSlikaUrl() { return slikaUrl; }
    public void setSlikaUrl(String slikaUrl) { this.slikaUrl = slikaUrl; }

    public String getKolicinaPakiranja() { return kolicinaPakiranja; }
    public void setKolicinaPakiranja(String kolicinaPakiranja) { this.kolicinaPakiranja = kolicinaPakiranja; }

    public Instant getPridobljenoOb() { return pridobljenoOb; }
    public void setPridobljenoOb(Instant pridobljenoOb) { this.pridobljenoOb = pridobljenoOb; }
}
