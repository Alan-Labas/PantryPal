package com.example.PantryPal.db.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "trgovine")
public class TrgovinaEntity {
    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false)
    private String ime;

    @Column(nullable = false)
    private String kraj;

    @Column(length = 500)
    private String opis;

    public TrgovinaEntity() {}

    public TrgovinaEntity(String id, String ime, String kraj, String opis) {
        this.id = id;
        this.ime = ime;
        this.kraj = kraj;
        this.opis = opis;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getIme() { return ime; }
    public void setIme(String ime) { this.ime = ime; }

    public String getKraj() { return kraj; }
    public void setKraj(String kraj) { this.kraj = kraj; }

    public String getOpis() { return opis; }
    public void setOpis(String opis) { this.opis = opis; }
}
