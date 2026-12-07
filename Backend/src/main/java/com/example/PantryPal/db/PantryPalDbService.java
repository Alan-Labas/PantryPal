package com.example.PantryPal.db;

import com.example.PantryPal.db.entity.PriljubljenReceptEntity;
import com.example.PantryPal.db.entity.TrgovinaEntity;
import com.example.PantryPal.db.entity.ZalogaEntity;
import com.example.PantryPal.db.entity.ZiviloEntity;
import com.example.PantryPal.db.repository.PriljubljenReceptRepository;
import com.example.PantryPal.db.repository.TrgovinaRepository;
import com.example.PantryPal.db.repository.ZalogaRepository;
import com.example.PantryPal.db.repository.ZiviloRepository;
import com.example.PantryPal.dogodki.PantryPalEventPublisher;
import com.example.PantryPal.service.XmlService;
import com.example.PantryPal.vao.Trgovina;
import com.example.PantryPal.vao.Zaloga;
import com.example.PantryPal.vao.Zivilo;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/**
 * Podatkovna storitev za relacijsko bazo MySQL (Spring Data JPA) – Naloga 6.
 * Ob prvem zagonu naloži začetne XML podatke iz Naloge 1, nato pa omogoča
 * trajno shranjevanje (CRUD) za domačo zalogo, živila in priljubljene recepte.
 */
@Service
public class PantryPalDbService {
    private final ZiviloRepository ziviloRepository;
    private final TrgovinaRepository trgovinaRepository;
    private final ZalogaRepository zalogaRepository;
    private final PriljubljenReceptRepository priljubljenReceptRepository;
    private final XmlService xmlService;
    private final ObjectProvider<PantryPalEventPublisher> eventPublisherProvider;

    public PantryPalDbService(
            ZiviloRepository ziviloRepository,
            TrgovinaRepository trgovinaRepository,
            ZalogaRepository zalogaRepository,
            PriljubljenReceptRepository priljubljenReceptRepository,
            XmlService xmlService,
            ObjectProvider<PantryPalEventPublisher> eventPublisherProvider
    ) {
        this.ziviloRepository = ziviloRepository;
        this.trgovinaRepository = trgovinaRepository;
        this.zalogaRepository = zalogaRepository;
        this.priljubljenReceptRepository = priljubljenReceptRepository;
        this.xmlService = xmlService;
        this.eventPublisherProvider = eventPublisherProvider;
    }

    @PostConstruct
    public void inicializirajBazoIzXmlCeJePrazna() {
        try {
            if (ziviloRepository.count() == 0) {
                Path zivilaPot = podatkovnaPot("zivila.xml");
                if (Files.exists(zivilaPot)) {
                    for (Zivilo z : xmlService.preberiZivila(zivilaPot)) {
                        ziviloRepository.save(new ZiviloEntity(
                                z.getId(), z.getIme(), z.getKategorija(), z.getEnota(), z.getOpis()
                        ));
                    }
                }
            }

            if (trgovinaRepository.count() == 0) {
                Path trgovinePot = podatkovnaPot("trgovine.xml");
                if (Files.exists(trgovinePot)) {
                    for (Trgovina t : xmlService.preberiTrgovine(trgovinePot)) {
                        trgovinaRepository.save(new TrgovinaEntity(
                                t.getId(), t.getIme(), t.getKraj(), t.getOpis()
                        ));
                    }
                }
            }

            if (zalogaRepository.count() == 0) {
                Path zalogaPot = podatkovnaPot("zaloga.xml");
                if (Files.exists(zalogaPot)) {
                    for (Zaloga z : xmlService.preberiZalogo(zalogaPot)) {
                        zalogaRepository.save(new ZalogaEntity(
                                z.getId(), z.getZiviloId(), z.getTrgovinaId(),
                                z.getKolicina(), z.getDatumNakupa(), z.getRokUporabe(), ""
                        ));
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("[PantryPalDbService] Začetna polnitev baze iz XML ni uspela: " + e.getMessage());
        }
    }

    private Path podatkovnaPot(String imeDatoteke) {
        Path neposredna = Path.of("data", imeDatoteke);
        return Files.exists(neposredna) ? neposredna : Path.of("Backend", "data", imeDatoteke);
    }

    // ==================== ZALOGA & ŽIVILA & TRGOVINE ====================

    public List<ZiviloEntity> vsaZivila() {
        return ziviloRepository.findAll().stream()
                .sorted(Comparator.comparing(ZiviloEntity::getIme, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public List<TrgovinaEntity> vseTrgovine() {
        return trgovinaRepository.findAll().stream()
                .sorted(Comparator.comparing(TrgovinaEntity::getIme, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public List<ZalogaEntity> vsaZaloga() {
        return zalogaRepository.findAll().stream()
                .sorted(Comparator.comparing(
                        z -> z.getRokUporabe() == null ? LocalDate.of(9999, 12, 31) : z.getRokUporabe()
                ))
                .toList();
    }

    public List<Zivilo> pridobiVsaZivilaVao() {
        return ziviloRepository.findAll().stream().map(this::vZiviloVao).toList();
    }

    public List<Trgovina> pridobiVseTrgovineVao() {
        return trgovinaRepository.findAll().stream().map(this::vTrgovinaVao).toList();
    }

    public List<Zaloga> pridobiVsoZalogoVao() {
        return zalogaRepository.findAll().stream().map(this::vZalogaVao).toList();
    }

    @Transactional
    public ZiviloEntity ustvariAliNajdiZivilo(
            String ime, String kategorija, String enota, String opis,
            String crtnaKoda, Double kcalNa100g, String nutriScore
    ) {
        if (crtnaKoda != null && !crtnaKoda.isBlank()) {
            Optional<ZiviloEntity> obstojecePoKodi = ziviloRepository.findFirstByCrtnaKoda(crtnaKoda.trim());
            if (obstojecePoKodi.isPresent()) {
                return obstojecePoKodi.get();
            }
        }
        if (ime != null && !ime.isBlank()) {
            Optional<ZiviloEntity> obstojecePoImenu = ziviloRepository.findFirstByImeIgnoreCase(ime.trim());
            if (obstojecePoImenu.isPresent()) {
                ZiviloEntity e = obstojecePoImenu.get();
                if (crtnaKoda != null && !crtnaKoda.isBlank()) e.setCrtnaKoda(crtnaKoda.trim());
                if (kcalNa100g != null) e.setKcalNa100g(kcalNa100g);
                if (nutriScore != null && !nutriScore.isBlank()) e.setNutriScore(nutriScore.trim().toUpperCase());
                return ziviloRepository.save(e);
            }
        }

        String novId = generirajNaslednjiId("H-", ziviloRepository.findAll().stream().map(ZiviloEntity::getId).toList());
        ZiviloEntity novo = new ZiviloEntity(
                novId,
                (ime == null || ime.isBlank()) ? "Neimenovano živilo" : ime.trim(),
                (kategorija == null || kategorija.isBlank()) ? "Ostalo" : kategorija.trim(),
                (enota == null || enota.isBlank()) ? "kos" : enota.trim(),
                opis == null ? "" : opis.trim()
        );
        if (crtnaKoda != null && !crtnaKoda.isBlank()) novo.setCrtnaKoda(crtnaKoda.trim());
        novo.setKcalNa100g(kcalNa100g);
        if (nutriScore != null && !nutriScore.isBlank()) novo.setNutriScore(nutriScore.trim().toUpperCase());
        return ziviloRepository.save(novo);
    }

    @Transactional
    public ZalogaEntity dodajZalogo(
            String ziviloId,
            String trgovinaId,
            Double kolicina,
            LocalDate datumNakupa,
            LocalDate rokUporabe,
            String opomba
    ) {
        if (ziviloId == null || !ziviloRepository.existsById(ziviloId)) {
            throw new IllegalArgumentException("Izbrano živilo (" + ziviloId + ") ne obstaja v bazi.");
        }
        String ciljnaTrgovina = trgovinaId;
        if (ciljnaTrgovina == null || ciljnaTrgovina.isBlank()) {
            ciljnaTrgovina = trgovinaRepository.findAll().stream()
                    .findFirst().map(TrgovinaEntity::getId)
                    .orElseThrow(() -> new IllegalArgumentException("V bazi ni nobene trgovine."));
        } else if (!trgovinaRepository.existsById(ciljnaTrgovina)) {
            throw new IllegalArgumentException("Izbrana trgovina (" + ciljnaTrgovina + ") ne obstaja v bazi.");
        }
        if (kolicina == null || kolicina <= 0) {
            throw new IllegalArgumentException("Količina mora biti večja od 0.");
        }

        String novId = generirajNaslednjiId("z-", zalogaRepository.findAll().stream().map(ZalogaEntity::getId).toList());
        ZalogaEntity nova = new ZalogaEntity(
                novId,
                ziviloId,
                ciljnaTrgovina,
                Math.round(kolicina * 100.0) / 100.0,
                datumNakupa == null ? LocalDate.now() : datumNakupa,
                rokUporabe,
                opomba == null ? "" : opomba.trim()
        );
        ZalogaEntity shranjena = zalogaRepository.save(nova);
        PantryPalEventPublisher publisher = eventPublisherProvider.getIfAvailable();
        if (publisher != null) {
            ZiviloEntity ziv = ziviloRepository.findById(shranjena.getZiviloId()).orElse(null);
            publisher.objaviZalogaDodana(
                    shranjena.getId(),
                    ziv == null ? shranjena.getZiviloId() : ziv.getIme(),
                    shranjena.getKolicina(),
                    ziv == null ? "kos" : ziv.getEnota(),
                    shranjena.getRokUporabe()
            );
        }
        return shranjena;
    }

    @Transactional
    public ZalogaEntity posodobiZalogo(
            String id,
            String ziviloId,
            String trgovinaId,
            Double kolicina,
            LocalDate datumNakupa,
            LocalDate rokUporabe,
            String opomba
    ) {
        ZalogaEntity obstojeca = zalogaRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Zapis zaloge '" + id + "' ne obstaja."));
        if (ziviloId != null && !ziviloId.isBlank()) {
            if (!ziviloRepository.existsById(ziviloId)) {
                throw new IllegalArgumentException("Živilo '" + ziviloId + "' ne obstaja.");
            }
            obstojeca.setZiviloId(ziviloId);
        }
        if (trgovinaId != null && !trgovinaId.isBlank()) {
            if (!trgovinaRepository.existsById(trgovinaId)) {
                throw new IllegalArgumentException("Trgovina '" + trgovinaId + "' ne obstaja.");
            }
            obstojeca.setTrgovinaId(trgovinaId);
        }
        if (kolicina != null) {
            if (kolicina < 0) {
                throw new IllegalArgumentException("Količina ne sme biti negativna.");
            }
            obstojeca.setKolicina(Math.round(kolicina * 100.0) / 100.0);
        }
        if (datumNakupa != null) {
            obstojeca.setDatumNakupa(datumNakupa);
        }
        obstojeca.setRokUporabe(rokUporabe);
        if (opomba != null) {
            obstojeca.setOpomba(opomba.trim());
        }
        obstojeca.setZadnjaPosodobitev(Instant.now());
        ZalogaEntity shranjena = zalogaRepository.save(obstojeca);
        PantryPalEventPublisher publisher = eventPublisherProvider.getIfAvailable();
        if (publisher != null) {
            ZiviloEntity ziv = ziviloRepository.findById(shranjena.getZiviloId()).orElse(null);
            publisher.objaviZalogaPosodobljena(
                    shranjena.getId(),
                    ziv == null ? shranjena.getZiviloId() : ziv.getIme(),
                    shranjena.getKolicina(),
                    ziv == null ? "kos" : ziv.getEnota(),
                    shranjena.getRokUporabe()
            );
        }
        return shranjena;
    }

    @Transactional
    public Optional<ZalogaEntity> spremeniKolicino(String id, double sprememba) {
        Optional<ZalogaEntity> najden = zalogaRepository.findById(id);
        if (najden.isEmpty()) return Optional.empty();
        ZalogaEntity e = najden.get();
        double nova = Math.max(0D, Math.round((e.getKolicina() + sprememba) * 100.0) / 100.0);
        e.setKolicina(nova);
        e.setZadnjaPosodobitev(Instant.now());
        ZalogaEntity shranjena = zalogaRepository.save(e);
        PantryPalEventPublisher publisher = eventPublisherProvider.getIfAvailable();
        if (publisher != null) {
            ZiviloEntity ziv = ziviloRepository.findById(shranjena.getZiviloId()).orElse(null);
            publisher.objaviZalogaPosodobljena(
                    shranjena.getId(),
                    ziv == null ? shranjena.getZiviloId() : ziv.getIme(),
                    shranjena.getKolicina(),
                    ziv == null ? "kos" : ziv.getEnota(),
                    shranjena.getRokUporabe()
            );
        }
        return Optional.of(shranjena);
    }

    @Transactional
    public void izbrisiZalogo(String id) {
        ZalogaEntity obstojeca = zalogaRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Zapis zaloge '" + id + "' ne obstaja."));
        String imeZivila = ziviloRepository.findById(obstojeca.getZiviloId())
                .map(ZiviloEntity::getIme)
                .orElse(obstojeca.getZiviloId());
        zalogaRepository.deleteById(id);
        PantryPalEventPublisher publisher = eventPublisherProvider.getIfAvailable();
        if (publisher != null) {
            publisher.objaviZalogaIzbrisana(id, imeZivila);
        }
    }

    // ==================== PRILJUBLJENI RECEPTI (CRUD) ====================

    public List<PriljubljenReceptEntity> vsiPriljubljeniRecepti() {
        return priljubljenReceptRepository.findAllByOrderByShranjenoObDesc();
    }

    @Transactional
    public PriljubljenReceptEntity shraniPriljubljenRecept(PriljubljenReceptEntity recept) {
        if (recept.getNaslov() == null || recept.getNaslov().isBlank()) {
            throw new IllegalArgumentException("Naslov recepta je obvezen.");
        }
        if (recept.getVirTip() == null || recept.getVirTip().isBlank()) {
            recept.setVirTip("ROČNO");
        }
        if (recept.getOcena() == null) {
            recept.setOcena(5);
        } else {
            recept.setOcena(Math.clamp(recept.getOcena(), 1, 5));
        }
        recept.setShranjenoOb(Instant.now());
        PriljubljenReceptEntity shranjen = priljubljenReceptRepository.save(recept);
        PantryPalEventPublisher publisher = eventPublisherProvider.getIfAvailable();
        if (publisher != null) {
            publisher.objaviReceptShranjen(shranjen.getId(), shranjen.getNaslov(), shranjen.getKategorija());
        }
        return shranjen;
    }

    @Transactional
    public PriljubljenReceptEntity posodobiPriljubljenRecept(Long id, String opombaUporabnika, Integer ocena, String naslov) {
        PriljubljenReceptEntity obstojec = priljubljenReceptRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Priljubljen recept #" + id + " ne obstaja."));
        if (naslov != null && !naslov.isBlank()) {
            obstojec.setNaslov(naslov.trim());
        }
        if (opombaUporabnika != null) {
            obstojec.setOpombaUporabnika(opombaUporabnika.trim());
        }
        if (ocena != null) {
            obstojec.setOcena(Math.clamp(ocena, 1, 5));
        }
        return priljubljenReceptRepository.save(obstojec);
    }

    @Transactional
    public void izbrisiPriljubljenRecept(Long id) {
        PriljubljenReceptEntity obstojec = priljubljenReceptRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Priljubljen recept #" + id + " ne obstaja."));
        String naslov = obstojec.getNaslov();
        priljubljenReceptRepository.deleteById(id);
        PantryPalEventPublisher publisher = eventPublisherProvider.getIfAvailable();
        if (publisher != null) {
            publisher.objaviReceptIzbrisan(id, naslov);
        }
    }

    // ==================== POMOŽNE METODE ====================

    private String generirajNaslednjiId(String predpona, List<String> obstojeci) {
        int max = 0;
        for (String id : obstojeci) {
            if (id != null && id.startsWith(predpona)) {
                try {
                    int n = Integer.parseInt(id.substring(predpona.length()));
                    if (n > max) max = n;
                } catch (NumberFormatException ignored) {}
            }
        }
        return predpona + (max + 1);
    }

    private Zivilo vZiviloVao(ZiviloEntity e) {
        Zivilo z = new Zivilo();
        z.setId(e.getId());
        z.setIme(e.getIme());
        z.setKategorija(e.getKategorija());
        z.setEnota(e.getEnota());
        z.setOpis(e.getOpis());
        return z;
    }

    private Trgovina vTrgovinaVao(TrgovinaEntity e) {
        Trgovina t = new Trgovina();
        t.setId(e.getId());
        t.setIme(e.getIme());
        t.setKraj(e.getKraj());
        t.setOpis(e.getOpis());
        return t;
    }

    private Zaloga vZalogaVao(ZalogaEntity e) {
        Zaloga z = new Zaloga();
        z.setId(e.getId());
        z.setZiviloId(e.getZiviloId());
        z.setTrgovinaId(e.getTrgovinaId());
        z.setKolicina(e.getKolicina());
        z.setDatumNakupa(e.getDatumNakupa());
        z.setRokUporabe(e.getRokUporabe());
        return z;
    }
}
