package com.example.PantryPal.db.entity;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "priljubljeni_recepti")
public class PriljubljenReceptEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String naslov;

    private String kategorija;

    @Column(nullable = false, length = 64)
    private String virTip;

    @Column(length = 500)
    private String virUrl;

    private String porcije;

    private String skupniCas;

    @Column(length = 4000)
    private String sestavineTekst;

    @Column(length = 2000)
    private String opombaUporabnika;

    private Integer ocena;

    private Instant shranjenoOb;

    public PriljubljenReceptEntity() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNaslov() { return naslov; }
    public void setNaslov(String naslov) { this.naslov = naslov; }

    public String getKategorija() { return kategorija; }
    public void setKategorija(String kategorija) { this.kategorija = kategorija; }

    public String getVirTip() { return virTip; }
    public void setVirTip(String virTip) { this.virTip = virTip; }

    public String getVirUrl() { return virUrl; }
    public void setVirUrl(String virUrl) { this.virUrl = virUrl; }

    public String getPorcije() { return porcije; }
    public void setPorcije(String porcije) { this.porcije = porcije; }

    public String getSkupniCas() { return skupniCas; }
    public void setSkupniCas(String skupniCas) { this.skupniCas = skupniCas; }

    public String getSestavineTekst() { return sestavineTekst; }
    public void setSestavineTekst(String sestavineTekst) { this.sestavineTekst = sestavineTekst; }

    public String getOpombaUporabnika() { return opombaUporabnika; }
    public void setOpombaUporabnika(String opombaUporabnika) { this.opombaUporabnika = opombaUporabnika; }

    public Integer getOcena() { return ocena; }
    public void setOcena(Integer ocena) { this.ocena = ocena; }

    public Instant getShranjenoOb() { return shranjenoOb; }
    public void setShranjenoOb(Instant shranjenoOb) { this.shranjenoOb = shranjenoOb; }
}
