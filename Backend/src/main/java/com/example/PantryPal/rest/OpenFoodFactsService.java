package com.example.PantryPal.rest;

import com.example.PantryPal.db.entity.PrehranskiIzdelekEntity;
import com.example.PantryPal.db.repository.PrehranskiIzdelekRepository;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Zunanji REST API odjemalec za Open Food Facts (Naloga 6).
 * Za hitro iskanje uporablja uradni iskalnik Open Food Facts Search-a-licious
 * (https://search.openfoodfacts.org/search), za iskanje po črtni kodi pa API v2
 * (https://world.openfoodfacts.org/api/v2/product/{ean}.json).
 * Rezultate predpomni v MySQL bazi za ažurnost in odpornost.
 */
@Service
public class OpenFoodFactsService {
    public static final String SEARCH_API_BASE = "https://search.openfoodfacts.org/search";
    public static final String API_BASE = "https://world.openfoodfacts.org/api/v2";
    private static final String SEARCH_FIELDS = "code,product_name,brands,nutriscore_grade,nutriments,image_url,quantity";
    private static final String PRODUCT_FIELDS = "code,product_name,brands,categories,nutriscore_grade,nutriments,image_small_url,image_url,quantity";
    private static final Duration TTL = Duration.ofMinutes(60);

    public static final Map<String, String> KATEGORIJE_SL_V_EN = Map.ofEntries(
            Map.entry("mleko", "milk"),
            Map.entry("jogurt", "yogurt"),
            Map.entry("testenine", "pasta"),
            Map.entry("sir", "cheese"),
            Map.entry("oljcno-olje", "olive oil"),
            Map.entry("kosmici", "oats"),
            Map.entry("tuna", "tuna"),
            Map.entry("kruh", "bread"),
            Map.entry("riz", "rice")
    );

    private final PrehranskiIzdelekRepository repository;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public record RezultatPrehrane(
            String vir,
            String poizvedba,
            boolean izPredpomnilnika,
            String casOsvezitve,
            List<PrehranskiIzdelekEntity> izdelki
    ) {}

    public OpenFoodFactsService(PrehranskiIzdelekRepository repository) {
        this.repository = repository;
    }

    public List<PrehranskiIzdelekEntity> pridobiShranjeneIzdelke() {
        return repository.findAllByOrderByPridobljenoObDesc();
    }

    public RezultatPrehrane poisciPoKategoriji(String kategorija, boolean prisiliOsvezitev) throws IOException {
        String cista = (kategorija == null || kategorija.isBlank()) ? "mleko" : kategorija.trim().toLowerCase(Locale.ROOT);
        String iskalniPojem = KATEGORIJE_SL_V_EN.getOrDefault(cista, cista);

        List<PrehranskiIzdelekEntity> predpomnjeni = repository.findAllByOrderByPridobljenoObDesc().stream()
                .filter(p -> p.getKategorija() != null && p.getKategorija().equalsIgnoreCase(cista))
                .toList();

        boolean jeSveze = !predpomnjeni.isEmpty() && predpomnjeni.stream()
                .allMatch(p -> p.getPridobljenoOb() != null
                        && Duration.between(p.getPridobljenoOb(), Instant.now()).compareTo(TTL) < 0);

        if (!prisiliOsvezitev && jeSveze) {
            return new RezultatPrehrane(
                    SEARCH_API_BASE,
                    cista,
                    true,
                    predpomnjeni.getFirst().getPridobljenoOb().toString(),
                    predpomnjeni
            );
        }

        try {
            String url = SEARCH_API_BASE + "?q="
                    + URLEncoder.encode(iskalniPojem, StandardCharsets.UTF_8)
                    + "&sort_by=unique_scans_n&page_size=9&fields=" + SEARCH_FIELDS;

            JsonNode root = izvediGetJson(url);
            JsonNode items = root.path("hits").isArray() ? root.path("hits") : root.path("products");
            List<PrehranskiIzdelekEntity> novi = new ArrayList<>();
            Instant zdaj = Instant.now();

            if (items.isArray()) {
                for (JsonNode node : items) {
                    PrehranskiIzdelekEntity ent = razcleniIzdelek(node, cista, zdaj);
                    if (ent != null) {
                        novi.add(repository.save(ent));
                    }
                }
            }
            return new RezultatPrehrane(url, cista, false, zdaj.toString(), novi);
        } catch (IOException e) {
            if (!predpomnjeni.isEmpty()) {
                return new RezultatPrehrane(
                        SEARCH_API_BASE + " (lokalni predpomnilnik v MySQL bazi)",
                        cista,
                        true,
                        predpomnjeni.getFirst().getPridobljenoOb().toString(),
                        predpomnjeni
                );
            }
            throw e;
        }
    }

    public RezultatPrehrane poisciPoCrtniKodi(String crtnaKoda) throws IOException {
        String koda = crtnaKoda == null ? "" : crtnaKoda.replaceAll("[^0-9]", "");
        if (koda.length() < 8) {
            throw new IllegalArgumentException("Vnesi veljavno črtno kodo EAN (vsaj 8 števk, npr. 3017620422003).");
        }

        String url = API_BASE + "/product/" + koda + ".json?fields=" + PRODUCT_FIELDS;
        try {
            JsonNode root = izvediGetJson(url);
            if (root.path("status").asInt(0) == 0 || root.path("product").isMissingNode()) {
                throw new IllegalArgumentException("Izdelek s črtno kodo " + koda + " ni bil najden na Open Food Facts.");
            }
            Instant zdaj = Instant.now();
            PrehranskiIzdelekEntity ent = razcleniIzdelek(root.path("product"), "EAN-" + koda, zdaj);
            if (ent == null) {
                throw new IllegalArgumentException("Izdelek nima dovolj podatkov za prikaz.");
            }
            ent.setKoda(koda);
            PrehranskiIzdelekEntity shranjen = repository.save(ent);
            return new RezultatPrehrane(url, koda, false, zdaj.toString(), List.of(shranjen));
        } catch (IOException e) {
            Optional<PrehranskiIzdelekEntity> izBaze = repository.findById(koda);
            if (izBaze.isPresent()) {
                return new RezultatPrehrane(
                        url + " (predpomnilnik)",
                        koda,
                        true,
                        String.valueOf(izBaze.get().getPridobljenoOb()),
                        List.of(izBaze.get())
                );
            }
            throw e;
        }
    }

    protected JsonNode izvediGetJson(String url) throws IOException {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(12))
                    .header("User-Agent", "PantryPal-StudentProject/1.0 (UM FERI TIDS)")
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() != 200) {
                throw new IOException("Open Food Facts REST API je vrnil HTTP " + resp.statusCode());
            }
            return mapper.readTree(resp.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Zahteva na Open Food Facts API je bila prekinjena.", e);
        }
    }

    private PrehranskiIzdelekEntity razcleniIzdelek(JsonNode node, String kategorijaOznaka, Instant zdaj) {
        String code = node.path("code").asString("").trim();
        String name = node.path("product_name").asString("").trim();
        if (code.isEmpty() || name.isEmpty()) {
            return null;
        }
        JsonNode nut = node.path("nutriments");
        PrehranskiIzdelekEntity e = new PrehranskiIzdelekEntity();
        e.setKoda(code);
        e.setIme(name);
        e.setZnamka(preberiZnamko(node.path("brands")));
        e.setKategorija(kategorijaOznaka);

        String ns = node.path("nutriscore_grade").asString("").trim().toUpperCase(Locale.ROOT);
        e.setNutriScore(ns.matches("[A-E]") ? ns : "N/A");

        e.setKcalNa100g(preberiStevilo(nut, "energy-kcal_100g"));
        e.setBeljakovineG(preberiStevilo(nut, "proteins_100g"));
        e.setOgljikoviHidratiG(preberiStevilo(nut, "carbohydrates_100g"));
        e.setMascobeG(preberiStevilo(nut, "fat_100g"));

        String slika = node.path("image_url").asString("").trim();
        if (slika.isEmpty()) {
            slika = node.path("image_small_url").asString("").trim();
        }
        e.setSlikaUrl(slika);
        e.setKolicinaPakiranja(node.path("quantity").asString(""));
        e.setPridobljenoOb(zdaj);
        return e;
    }

    private String preberiZnamko(JsonNode brandsNode) {
        if (brandsNode == null || brandsNode.isMissingNode() || brandsNode.isNull()) {
            return "";
        }
        if (brandsNode.isArray()) {
            List<String> deli = new ArrayList<>();
            for (JsonNode b : brandsNode) {
                String s = b.asString("").trim();
                if (s.contains(":")) {
                    s = s.substring(s.indexOf(':') + 1).trim();
                }
                if (!s.isEmpty()) {
                    deli.add(s);
                }
            }
            return String.join(", ", deli.stream().distinct().limit(2).toList());
        }
        return brandsNode.asString("").trim();
    }

    private Double preberiStevilo(JsonNode nut, String kljuc) {
        JsonNode n = nut.path(kljuc);
        if (n.isNumber()) {
            return Math.round(n.asDouble() * 10.0) / 10.0;
        }
        return null;
    }
}
