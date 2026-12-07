# Naloga 6: Celovita spletna aplikacija PantryPal (Backend + Frontend + MySQL + Ažurnost 4+ zunanjih virov)

Projekt **PantryPal** združuje zaledje (**Java / Spring Boot 4**), interaktiven uporabniški vmesnik (**React + TypeScript + Tailwind CSS v4**) in trajno relacijsko podatkovno bazo (**MySQL 8 + Spring Data JPA**).

## 1. Podatkovna baza (MySQL 8 + Spring Data JPA)

- **Hitri zagon MySQL + phpMyAdmin prek Dockerja:**
  ```bash
  docker compose up -d
  ```
  - MySQL teče na `localhost:3306` (baza: `pantrypal`, uporabnik: `pantrypal`, geslo: `pantrypal123`).
  - phpMyAdmin je na voljo na `http://localhost:8081` za vizualni pregled vseh tabel.
- Če uporabljaš lasten lokalni MySQL strežnik, lahko nastavitve v [`Backend/src/main/resources/application.properties`](Backend/src/main/resources/application.properties) prepišeš prek `Backend/.env` (`MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DB`, `MYSQL_USER`, `MYSQL_PASSWORD`). Baza se ob povezavi ustvari samodejno (`createDatabaseIfNotExist=true`).
- Ob prvem zagonu [`PantryPalDbService`](Backend/src/main/java/com/example/PantryPal/db/PantryPalDbService.java) samodejno prenese začetne podatke iz `zivila.xml`, `trgovine.xml` in `zaloga.xml` v MySQL tabele `zivila`, `trgovine` in `zaloga`.
- Entitete v MySQL bazi:
  - `ZiviloEntity` – katalog živil (vključno s črtno kodo EAN, kcal in Nutri-Score)
  - `TrgovinaEntity` – trgovine nakupa
  - `ZalogaEntity` – dejanska domača zaloga (polni CRUD: dodajanje, urejanje, brisanje, iskanje, filtriranje)
  - `PriljubljenReceptEntity` – shranjeni priljubljeni recepti iz Kulinarika.net ali AI predlogov z ocenami in osebnimi opombami (polni CRUD)
  - `PrehranskiIzdelekEntity` – predpomnjeni izdelki iz Open Food Facts REST API v2
  - `ZunanjiVirStatusEntity` – evidenca ažurnosti in zadnje sinhronizacije vseh zunanjih virov

## 2. Zunanji viri in različne tehnologije (več kot 4!)

| # | Zunanji vir / storitev | Uporabljena tehnologija | Vloga v aplikaciji |
|---|---|---|---|
| 1 | **Kulinarika.net** | **Web Scraping (Jsoup HTML Parser)** | Zajem receptov s spleta ter shranjevanje med priljubljene v bazo |
| 2 | **SURS / OPSI (`2780705S.PX`)** | **PCAXIS (`.px`)** | Statistika odpadne hrane v Sloveniji in grafični prikaz (Chart.js) |
| 3 | **Open Food Facts API v2** | **Javni REST API (JSON)** | Hranilne vrednosti (kcal, makrohranila, Nutri-Score), iskanje po EAN črtni kodi in 1-klik dodajanje v domačo zalogo |
| 4 | **Google Gemini API** | **LLM API (HTTPS JSON)** | Dinamični predlogi receptov glede na aktualno zalogo v MySQL bazi in rok uporabe |
| 5 | **PantryPalGrpcService** | **gRPC + Protocol Buffers** | 4 RPC klici (3× Unary + 1× Server-Side Streaming v realnem času) nad MySQL bazo |
| 6 | **PantryPalPipeWorkerMain** | **Poimenovane cevi (Named Pipes IPC)** | Medprocesna analiza tveganja zavržene hrane in pametni nakupovalni seznam |

## 3. Zagotovljena ažurnost podatkov

- [`AzurnostPodatkovService`](Backend/src/main/java/com/example/PantryPal/sync/AzurnostPodatkovService.java) uporablja Spring `@EnableScheduling` in `@Scheduled` (privzeto vsakih 60 minut), da v ozadju samodejno osvežuje zunanje vire (SURS PCAXIS, Open Food Facts REST API) ter preverja lokalno zbirko.
- Poleg urnika deluje tudi **osveževanje ob obisku strani** (če je predpomnjen podatek starejši od TTL 60 min) ter ročni gumb **»Osveži vse zunanje vire zdaj«** na nadzorni plošči (`/`).

## 4. Interaktivne akcije v uporabniškem vmesniku

- **Zaloga (`/zaloga`)**: iskanje, filtriranje po datumu/trgovini/živilu, dodajanje novih zapisov (ali novih živil), urejanje količine/roka/opomb, brisanje ter izvoz `filtrirano.json` in `filtrirano.xml`.
- **Prehrana (`/prehrana`)**: brskanje po kategorijah in iskanje po EAN kodi prek Open Food Facts REST API ter 1-klik dodajanje izdelka v MySQL zalogo.
- **Recepti (`/recepti`) & AI Asistent (`/ai-asistent`)**: zajem receptov, generiranje AI predlogov ter shranjevanje, ocenjevanje (1–5), urejanje opomb in brisanje priljubljenih receptov v MySQL bazi.
