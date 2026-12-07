# Naloga 7: Poimenovane cevi (Named Pipes IPC) v PantryPal

V projektu **PantryPal** je implementirana medprocesna komunikacija (IPC) med **dvema ločenima procesoma operacijskega sistema** prek pravih poimenovanih cevi (**POSIX FIFO** z `mkfifo`).

## 1. Dva ločena OS procesa

1. **Odjemalski proces (Spring Boot Backend):** [`PantryPalPipeClientService`](Backend/src/main/java/com/example/PantryPal/pipe/PantryPalPipeClientService.java)
2. **Strežniški proces (samostojen JVM z lastnim OS PID):** [`PantryPalPipeWorkerMain`](Backend/src/main/java/com/example/PantryPal/pipe/PantryPalPipeWorkerMain.java)

Procesa komunicirata prek dveh poimenovanih cevi v mapi začasnih datotek (`<tmpdir>/pantrypal-pipes/`):
- `pantrypal_req.pipe` (zahteva: odjemalec → strežnik)
- `pantrypal_res.pipe` (odgovor: strežnik → odjemalec)

Vsak odgovor v aplikaciji izpiše oba identifikatorja procesov (`Odjemalec PID` ≠ `Strežnik PID`) ter natančni poti obeh FIFO datotek na datotečnem sistemu.

## 2. Domenski podatki (nepreenostavna vsebina)

Odjemalec čez poimenovano cev pošlje celotno aktualno domačo zalogo iz MySQL baze skupaj z nastavitvami gospodinjstva (`referencniDatum`, `steviloOseb`, `pragNujnostiDni`, `dnevniProracunEur`).

Strežniški proces na podlagi prejetih podatkov izračuna in vrne po povratni cevi:
- **Indeks tveganja zavrženja hrane (0–100)** in stopnjo tveganja (`NIZKO`, `SREDNJE`, `VISOKO`, `KRITIČNO`),
- **Ocenjeno vrednost ogrožene hrane (€)** glede na celotno vrednost zaloge,
- **Prioritetni načrt porabe** (urejen po dnevih do poteka roka s priporočenim obrokom in konkretnim ukrepom),
- **Pametni nakupovalni seznam** (manjkajoče osnovne kategorije in artikli z nizko količino z okvirno ceno),
- **Analizo stanja po kategorijah**.

## 3. Obvladovanje nedostopnosti procesa in nemotena uporabniška izkušnja

- Pred odpiranjem cevi odjemalec neblokirajoče preveri obstoj FIFO datotek in živost strežniškega OS procesa (`ProcessHandle.of(pid)`).
- Če proces ni takoj dosegljiv, izvede **večkratni poskus (retry z zakasnitvijo)** in celoten I/O zavaruje s **časovno omejitvijo (timeout)** v ločeni niti (`ExecutorService` + `Future.get`).
- Na strani `/cevi` v spletnem vmesniku (in v konzolni možnosti `6`) sta na voljo gumba **»Ustavi strežnik (test nedostopnosti)«** in **»Zaženi strežniški proces«** ter drsnik **Simulirana zakasnitev (ms)**, s katerima lahko v živo preverite, da aplikacija nikoli ne zamrzne in uporabniku prijazno prikaže stanje.

## 4. Testiranje in ročni zagon

Avtomatski test [`PantryPalPipeTests`](Backend/src/test/java/com/example/PantryPal/pipe/PantryPalPipeTests.java) preveri:
1. odziv, ko strežniški proces ni zagnan (`STREZNIK_NI_DOSTOPEN`),
2. zagon ločenega OS procesa in izmenjavo domenskih podatkov (`odjemalecPid != streznikPid`),
3. varno prekinitev ob prekoračitvi časovne omejitve (`CASOVNA_OMEJITEV`).

```bash
cd Backend
./mvnw test -Dtest=PantryPalPipeTests
```
