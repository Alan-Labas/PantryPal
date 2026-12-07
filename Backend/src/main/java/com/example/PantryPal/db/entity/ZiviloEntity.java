package com.example.PantryPal.db.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "zivila")
public class ZiviloEntity {
    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false)
    private String ime;

    @Column(nullable = false)
    private String kategorija;

    @Column(nullable = false, length = 32)
    private String enota;

    @Column(length = 500)
    private String opis;

    @Column(length = 64)
    private String crtnaKoda;

    private Double kcalNa100g;

    @Column(length = 16)
    private String nutriScore;

    public ZiviloEntity() {}

    public ZiviloEntity(String id, String ime, String kategorija, String enota, String opis) {
        this.id = id;
        this.ime = ime;
        this.kategorija = kategorija;
        this.enota = enota;
        this.opis = opis;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getIme() { return ime; }
    public void setIme(String ime) { this.ime = ime; }

    public String getKategorija() { return kategorija; }
    public void setKategorija(String kategorija) { this.kategorija = kategorija; }

    public String getEnota() { return enota; }
    public void setEnota(String enota) { this.enota = enota; }

    public String getOpis() { return opis; }
    public void setOpis(String opis) { this.opis = opis; }

    public String getCrtnaKoda() { return crtnaKoda; }
    public void setCrtnaKoda(String crtnaKoda) { this.crtnaKoda = crtnaKoda; }

    public Double getKcalNa100g() { return kcalNa100g; }
    public void setKcalNa100g(Double kcalNa100g) { this.kcalNa100g = kcalNa100g; }

    public String getNutriScore() { return nutriScore; }
    public void setNutriScore(String nutriScore) { this.nutriScore = nutriScore; }
}
