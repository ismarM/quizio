# Naloga 7 – Model kakovosti in specifikacija merjenja programske rešitve Quizio

Izvajalec: Ismar. Status: **specifikacija pripravljena, meritve niso izvedene** (zahteva naloge).

Pri pripravi sem uporabil AI-asistenta. Pogovor z agentom je priložen v datoteki `POGOVOR_Z_AGENTOM.md`. To je **berljiv izvoz s prikritimi skrivnostmi (redacted)**, ne surov zapis seje. Izvoz vsebuje vsa sporočila uporabnika in vsa besedila asistenta; **podrobni izpisi orodij (vsebine prebranih datotek in ukazov) ter notranje razmišljanje modela so v izvozu izpuščeni**. Surovega zapisa seje (JSONL) ne prilagam.

---

## 1. Uvod in namen

Quizio je spletna platforma za kvize (Next.js BFF, Go REST API, PostgreSQL, Firebase Authentication). Administratorji ustvarjajo in objavljajo kvize, prijavljeni uporabniki jih rešujejo ob strežniško nadzorovani časovni omejitvi, rezultati pa se sproti prikazujejo na lestvici (SSE).

Namen naloge je pripraviti presojo kakovosti po postopku ISO/IEC 25040 na podlagi modela kakovosti ISO/IEC 25010:2023: izbrati karakteristike kakovosti, za vsako podkarakteristiko določiti merljivo metriko, kriterije odločanja in postopek merjenja ter kritično preveriti, ali metrika res meri to, kar želimo. **Meritev v tej nalogi ne izvajam.**

## 2. Obseg presoje in okvir ISO/IEC 25040

**Objekt presoje:** Quizio na commitu, ki ga bom zabeležil ob začetku meritev; lokalni Docker Compose (Next.js, Go, PostgreSQL 16) z zunanjo odvisnostjo Firebase Authentication.

**Dokumentirane zahteve** izhajajo iz `docs/features.md` (FR/NFR), `docs/ARCHITECTURE.md` in SAD (`docs/Quizio_SAD.docx`, scenarija QS-01 in QS-02).

**Okvir ISO/IEC 25040:2024** ima pet aktivnosti. V tej nalogi so pripravljene prve tri:

| # | Aktivnost (Activity) | Kje v dokumentu | Status |
|---|---|---|---|
| 1 | Določitev presoje (Define the evaluation) | razdelki 1–3 | pripravljeno |
| 2 | Zasnova presoje (Design the evaluation) | razdelki 4–6 | pripravljeno |
| 3 | Načrtovanje presoje (Plan the evaluation) | razdelek 7 | pripravljeno |
| 4 | Izvedba presoje (Execute the evaluation) | – | **izven obsega te naloge** |
| 5 | Zaključek presoje (Conclude the evaluation) | – | **izven obsega te naloge** |

Uspešno opravljene metrike ne dokazujejo skladnosti Quizia z ISO/IEC 25010 ali z drugim standardom. Presoja velja samo za izbrani obseg (sedem metrik).

## 3. Model kakovosti

Poimenovanje sledi modelu ISO/IEC 25010:2023 (ne starejšemu modelu 2011); slovenski prevodi so moji in jih uporabljam dosledno.

### 3.1 Izbrane karakteristike in utemeljitev

| Karakteristika (Characteristic) | Utemeljitev za Quizio |
|---|---|
| **Funkcionalna ustreznost (Functional suitability)** | Jedro produkta so točkovanje, uveljavljanje časovne omejitve in lestvica. SAD §3.1 kot skrb uporabnikov in administratorjev izrecno navaja pravilne rezultate in pošteno obnašanje časovnika (FR-13..16, FR-18, NFR-05). |
| **Učinkovitost delovanja (Performance efficiency)** | NFR-06 določa številčno omejitev 200 ms za posodobitev lestvice, scenarij QS-01 opisuje sočasne zaključke, naloga 4 je že pokazala odzivnostne težave. |
| **Varnost (Security)** | Arhitektura temelji na podpisanih zahtevah BFF→Go (NFR-01, QS-02) in na uveljavljanju vlog (NFR-02). Napake bi omogočile ponarejanje zahtev ali nepooblaščene spremembe kvizov. |

Drugih karakteristik (npr. zanesljivost, vzdržljivost) ne vključujem, da ostane obseg obvladljiv. To ni trditev, da so nepomembne.

### 3.2 Izbrane podkarakteristike

| Podkarakteristika (Subcharacteristic) | Pomen za Quizio |
|---|---|
| Funkcionalna pravilnost (Functional correctness) | točke, razvrstitev na lestvici in časovna omejitev so pravilni |
| Časovno obnašanje (Time behaviour) | lestvica se posodobi dovolj hitro (NFR-06); strani se odzivajo v sprejemljivem času |
| Zmogljivost (Capacity) | sistem ob ciljnem številu sočasnih uporabnikov ostane pravilen (NFR-08) |
| Pristnost (Authenticity) | Go API sprejme samo zahteve, ki jih je podpisal BFF (NFR-01) |
| Celovitost (Integrity) | podatkov ne more spreminjati nepooblaščen akter (NFR-02) |

Poimenovanje temelji na ISO/IEC 25010:2023 (vir 2) in na povzetku na portalu iso25000.com (vir 3). Dobesednih definicij iz standarda ne povzemam; pomen podkarakteristik opisujem z lastnimi besedami v povezavi s Quiziom.

### 3.3 Razvrstitev pragov

Za vsak sprejemni kriterij navajam, kakšnega izvora je:

- **[A]** izrecno dokumentirana številčna zahteva projekta,
- **[B]** številčni kriterij, izpeljan iz dokumentirane kvalitativne zahteve,
- **[C]** novo predlagan projektni sprejemni kriterij (moja odločitev, ni zahteva projekta),
- **[D]** zunanja referenca.

Nobenega praga ne predstavljam kot zahteve ISO. ISO/IEC 25010 številčnih pragov ne predpisuje.

## 4. Povzetek metrik

| ID | Podkarakteristika | Metrika | Prag (izvor) |
|---|---|---|---|
| FC-1 | Functional correctness | Pravilnost točk in razvrstitve proti neodvisnemu pričakovanemu rezultatu | vsi vektorji se ujemajo; toleranca 1e-9 (C) |
| FC-2 | Functional correctness | Strežniško uveljavljanje časovne omejitve | vseh 5 mejnih scenarijev uspešnih (B) |
| TB-1 | Time behaviour | Zakasnitev od zaključka poskusa do SSE posodobitve lestvice | vsak dogodek ≤ 200 ms (A) |
| TB-2 | Time behaviour | Odzivni čas `/quizzes` prek BFF pri 50 VU | p95 ≤ 500 ms v stabilni fazi (C); napake zahtev < 1 % (C); 0 prekinjenih/izpuščenih iteracij (C) |
| CA-1 | Capacity | Sočasni zaključki 50 uporabnikov | 100 % uspešnih (B), 0 kršitev podatkov (B), p95 ≤ 1000 ms (C), N = 50 (C) |
| AU-1 | Authenticity | Zavrnitev ponarejenih zahtev BFF→Go | 100 % negativnih primerov zavrnjenih; meja 10 s (A), delež (B) |
| IN-1 | Integrity | Zavrnitev nepooblaščenih spreminjajočih operacij | 100 % (B) |

### 4.1 Pravilo odločanja

Presoja izbranega obsega je **uspešna (PASS)**, če vseh sedem metrik izpolni svoje sprejemne kriterije. Če katera metrika ne izpolni kriterija, je presoja **neuspešna (FAIL)**. Meritve, ki so neveljavne ali nedosegljive (okolje ni bilo pravilno pripravljeno, orodje je odpovedalo, rezultat je neodločen), **poročam ločeno kot neveljavne (INVALID)**; ne štejejo kot uspešne. Če je vsaj ena metrika FAIL, je skupna ocena FAIL, ne glede na ostale. Če nobena ni FAIL, a je vsaj ena INVALID, je skupna ocena »nedokončana« in PASS ni mogoče izdati, dokler se meritev ne ponovi veljavno.

Pogoji veljavnosti, ki jih zahteva vsaka metrika (npr. pozitivne kontrole), so del metrike. Praga ne spreminjam po ogledu rezultatov.

## 5. Specifikacije metrik

Vsaka specifikacija vsebuje: namen, formulo, enoto, prag in izvor, kriterij uspešno/neuspešno, postopek, orodja in podatke, relevantne datoteke ter kritično validacijo (relevantnost, izvedljivost, utemeljitev praga).

### FC-1 – Pravilnost točkovanja in razvrstitve (Functional correctness)

- **Namen:** preveriti, da so dosežene točke, največje točke in vrstni red na lestvici enaki pričakovanim. Točkovanje je implementirano dvakrat: v Go (`backend/internal/httpapi/shared/scoring.go`, `ScoreAttempt`, uporablja ga lestvica) in v UI (`next/src/components/attempts/AttemptResult.tsx`, `buildResultSummary`).
- **Formula:** `FC-1 = A / B`; `B` = število vnaprej določenih vektorjev, `A` = število vektorjev, kjer se ujemajo vsi uporabni elementi: točke v lestvici (Go), točke na strani rezultata (UI) in vrstni red na lestvici. Vrstni red se preverja samo pri vektorjih z več uporabniki; pri ostalih ni uporaben in se ne šteje. Poročam tudi delež po slojih (Go, UI).
- **Enota:** razmerje (%).
- **Prag:** `FC-1 = 100 %` pri `B ≥ 10`. **[C]**
- **Neodvisni pričakovani rezultat (oracle):** za vsak vektor v specifikaciji zapišem definicijo kviza in pričakovane točke kot konstante, ki sem jih izračunal ročno. Testna koda ne sme klicati `ScoreAttempt`, ne sme uporabljati logike iz `buildResultSummary` ali iz SQL poizvedb aplikacije.
- **Numerična toleranca:** vrednosti vprašanj so v bazi `FLOAT` (`migrations/000001_init.up.sql`, dvojna natančnost). Za vektorje z vrednostmi, ki so v dvojiškem zapisu natančne (npr. 0,5; 1,5), zahtevam enakost; za vektor z vrednostmi, ki niso natančne (0,1; 0,2; 0,3), dovolim absolutno napako ≤ 1e-9. Utemeljitev: napaka vsote nekaj dvojnih števil je več velikostnih razredov pod 1e-9, medtem ko je razumna najmanjša razlika v točkah (0,01) bistveno večja. UI prikazuje točke na eno decimalko (`formatNumberCompact`), zato vektorji za UI uporabljajo vrednosti z največ eno decimalko.
- **Pass/fail:** PASS, če `FC-1 = 100 %`. Vsak vektor z odstopanjem je FAIL. INVALID, če se kviz ali poskus ni mogel ustvariti.
- **Vektorji (vnaprej določeni):** brez odgovorov; vsi pravilni; vsi napačni; mešani (kot ISM-FT-02, 2/5 in 40 %); različne vrednosti vprašanj; vrednosti 0,5 in 1,5; vrednosti 0,1 / 0,2 / 0,3; kviz z enim vprašanjem; enako število točk in razlika v času (krajši čas je višje); različno število točk; odgovor, ki pripada drugemu vprašanju (možno samo z neposrednim zapisom v izolirano bazo, ker API tak odgovor zavrne).
- **Postopek:** za vsak vektor ustvarim kviz in ga objavim; poskus izvede namenski uporabnik prek UI (Playwright) ali podpisano zahtevo na Go; lestvico preberem iz začetnega SSE stanja (ne prek administratorskega REST `GET …/leaderboard` skozi BFF, ki po Omarjevi napaki iz naloge 6 vrača 404); rezultat preberem iz strani `/attempts/{id}/result`.
- **Orodja in podatki:** Playwright in podporne funkcije iz `testing/functional_testing/ismar/` (`login`, `createQuiz`, `publishQuiz`, `selectAnswer`, `checkEnvironment`); `pg` za stanje v izolirani bazi; namenska računa iz naloge 5.
- **Obstoječe delo za ponovno uporabo (moje):** scenarij ISM-FT-02 (`scenarios.spec.ts`), unit testi `ZK_NALOGE/ZK-naloga2/ismar/scoring_test.go` in poskus z namerno mutacijo iz naloge 5 (`totalScore += 1`), ki je pokazal, da ISM-FT-02 zazna napako v prikazu točk.
- **Relevantnost:** metrika neposredno primerja rezultate s pravilnimi vrednostmi, kar je definicija funkcionalne pravilnosti. Neodvisni pričakovani rezultat prepreči krožno preverjanje (aplikacija preverja samo sebe).
- **Izvedljivost:** visoka; večino infrastrukture imam. Omejitev: en poskus na uporabnika in kviz (`attempt_user_quiz_unique`), zato vsak vektor dobi svoj kviz. Opazovanje: UI izbere samo prvi pravilni odgovor (`answers.find(a => a.is_correct)`); ali je mogoče ustvariti več pravilnih odgovorov, moram preveriti v obrazcu, preden to vključim kot vektor.
- **Utemeljitev praga:** točkovanje je deterministično, zato je vsako odstopanje napaka. Dokumentirana je kvalitativna zahteva (SAD §3.1: pravilni rezultati), številka 100 % je moja odločitev **[C]**.

### FC-2 – Strežniško uveljavljanje časovne omejitve (Functional correctness)

- **Namen:** preveriti NFR-05, FR-14 in FR-15: časovnik je strežniški, po izteku sprememb ni, opuščen poskus se zaključi.
- **Referenca časa:** izključno strežnik. `start_time` nastavi `NOW()` v `CreateAttempt`, `time_taken` nastavi `FinalizeAttempt` ali `FinalizeAttemptIfExpired` (`backend/internal/db/queries/queries.sql`). Za primerjavo berem vrednosti neposredno iz izolirane baze (`time_taken` ima mikrosekundno ločljivost) in uporabljam `clock_timestamp()` baze, ne ure odjemalca. API (`time_taken_seconds`) cele sekunde dobi z **odsekanjem** (`NullTimeStringToSeconds` v `shared/null.go`); pri primerjavah prek API zato pričakujem `floor(time_taken)`.
- **Formula:** `FC-2 = A / 5`, `A` = število izpolnjenih scenarijev:
  1. S1: PATCH odgovora približno 5 s pred iztekom je sprejet (200) in shranjen.
  2. S2: PATCH približno 2 s po izteku je zavrnjen (409 `attempt_expired`) in v bazi ni novega odgovora.
  3. S3: opuščen poskus (brez `finish`) je po izteku ob prvem branju zaključen z `time_taken = časovna omejitev`.
  4. S4: ročni `finish` po približno 10 s: `e_pred ≤ time_taken ≤ e_po`, kjer sta `e_pred` in `e_po` pretečena čas (po uri baze), vzorčena tik pred zahtevo in tik po odgovoru.
  5. S5: drugi začetek istega kviza istega uporabnika vrne 409 `attempt_exists`.
- **Enota:** razmerje (število scenarijev od 5).
- **Prag:** `FC-2 = 5/5` v vsakem od 3 ponovitev. **[B]** (izpeljano iz kvalitativnega NFR-05 in FR-13..16; podrobni scenariji so moj načrt). Brez dodatne tolerance: S4 uporablja interval, ki izvira iz strežniške ure.
- **Pass/fail:** PASS, če so vsi scenariji izpolnjeni v vseh ponovitvah. FAIL, če je v katerikoli ponovitvi sprejeta sprememba po izteku ali je `time_taken` izven intervala. INVALID, če se kviz s kratko omejitvijo (30 s) ni ustvaril ali če je bila prekinjena povezava.
- **Postopek:** pravi čas (brez ponarejanja ure), kratka omejitev (30 s), preverjanje prek API in baze (brez UI, prelom v Firefoxu je že predmet KAN iz naloge 6).
- **Orodja in podatki:** Node skripta s podpisanimi zahtevami (`applyHmacHeaders` iz `next/src/lib/api/request-integrity.ts`, kot ga že uporablja `testing/functional_testing/ismar/support.ts`) in `pg`.
- **Obstoječe delo:** moj ISM-FT-03 (nadaljevanje po zaprtju zavihka) in `errors.spec.ts`; Omarjev OMR-FT-02 (samodejni zaključek po izteku) kot referenčni scenarij za UI, ki ga ta metrika ne ponavlja.
- **Relevantnost:** scenariji pokrivajo meje (tik pred izteklom, tik po izteku) in stanje po izteku, torej pravilnost uveljavljanja omejitve.
- **Izvedljivost:** visoka; trajanje je nekaj minut zaradi čakanja v realnem času.
- **Utemeljitev praga:** 100 % izhaja iz dokumentirane trdne zahteve, da po izteku ni mogoča sprememba; konkretna razdelitev na scenarije je moj predlog.

### TB-1 – Zakasnitev posodobitve lestvice (Time behaviour)

- **Zahteva:** NFR-06: »Leaderboard updates must be delivered to connected clients within 200ms of an attempt being finalised.« Številka je **[A]**. Dokumentacija ne določa percentila, zato velja **stroga razlaga: vsak merjeni dogodek mora izpolniti 200 ms**.
- **Kaj meri:** čas od zaključka poskusa (commit `time_taken`) do prihoda SSE dogodka z novo lestvico pri odjemalcu prek BFF (`/api/proxy/quizzes/{id}/leaderboard/stream`).
- **Časovne točke (ista gostiteljska ura, ločljivost ≈ 1 ms):**
  - `t_zahteva`: tik pred pošiljanjem `POST …/attempts/finish`.
  - `t_ntf`: sprejem obvestila `leaderboard_update` na lastni `LISTEN` povezavi testnega programa.
  - `t_sse`: prihod prvega SSE sporočila `data:`, katerega vsebina vsebuje vrstico uporabnika z dokončnimi vrednostmi tega poskusa.
- **Omejitev:** trenutek commita se od zunaj ne da neposredno opazovati. `t_ntf` je lahko le malo za commitom (zakasnitev dostave obvestila), zato `L_spodnja = t_sse − t_ntf` **meri le del celotne zakasnitve** in jo podcenjuje. `L_zgornja = t_sse − t_zahteva` zakasnitev precenjuje, ker vključuje obdelavo `finish` pred commitom. Pravo zakasnitev omejujeta: `L_spodnja ≤ L_prava ≤ L_zgornja`.
- **Formula in enota:** `L_zgornja = t_sse − t_zahteva` in `L_spodnja = t_sse − t_ntf` za vsak dogodek; enota milisekunde (ms).
- **Odločitev po dogodku:** dogodek je izpolnjen, če `L_zgornja ≤ 200 ms`; kršen, če `L_spodnja > 200 ms`; sicer je neodločen.
- **Prag in kriterij:** `max ≤ 200 ms` za vse dogodke. **PASS:** vsi dogodki izpolnjeni. **FAIL:** vsaj en dogodek kršen. **INVALID:** brez kršitve, a vsaj en dogodek neodločen (ne šteje kot PASS); v tem primeru ocenim, ali lahko uvedem natančnejše merjenje začetka.
- **Manjkajoči, podvojeni in združeni dogodki:**
  - *Manjkajoč:* če se ne pojavi dogodek z vrstico poskusa v 2 s, je dogodek kršen (zakasnitev nad mejo). Tak primer lahko pomeni tudi napako v `Broadcast`, ki preskoči počasnega odjemalca (`leaderboard_hub.go`).
  - *Podvojen:* šteje se prvi ustrezni dogodek; podvojene dogodke štejem in poročam, na odločitev ne vplivajo.
  - *Združen:* strežnik za isti kviz združuje obvestila v 100 ms oknu (NFR-08, debounce). Zato zaključke sprožam posamično, z razmikom ≥ 1 s; združevanje pri sočasnih zaključkih pokriva CA-1. Če en SSE dogodek pokrije več poskusov, to označim in poskuse obravnavam posamično z istim `t_sse`.
  - Začetno stanje po povezavi in komentarji `keep-alive` se ne štejejo. Prekinitev povezave med serijo razveljavi serijo (INVALID).
- **Dopolnilne statistike (niso kriterij):** mediana, p95 in maksimum za `L_zgornja` in `L_spodnja`.
- **Postopek:** `n = 50` posameznih zaključkov na vsako začetno velikost lestvice 10, 50 in 100 že zaključenih poskusov (velikost zabeležim za vsak dogodek, ker raste). `finish` sprožim s podpisanimi zahtevami za vnaprej vstavljene uporabnike (izolirana baza); SSE poslušam z eno namensko Firebase sejo prek BFF.
- **Orodja in podatki:** Node, `pg` (`LISTEN`), `fetch`/EventSource ali Playwright, `applyHmacHeaders`; vstavljeni uporabniki in poskusi v izolirani bazi.
- **Datoteke:** `backend/migrations/000004_leaderboard_notify.up.sql`, `quizzes/leaderboard_hub.go`, `quizzes/stream_leaderboard.go`, `quizzes/helpers.go` (`calculateLeaderboard`), `next/src/app/api/proxy/quizzes/[id]/leaderboard/stream/route.ts`.
- **Obstoječe delo:** Omarjev OMR-FT-03 (preverja funkcionalno pravilnost SSE lestvice, ne časa) kot referenca za poslušanje SSE; mojega obstoječega testa za SSE nimam, zato bo skripta nova, z isto zaščito okolja (`checkEnvironment`) in podpisom (`applyHmacHeaders`) kot v `testing/functional_testing/ismar/support.ts`.
- **Relevantnost:** neposredno preverja zahtevo NFR-06 in ne nadomestka. Meritev je občutljiva na znane dejavnike: fiksni premor 100 ms v `triggerUpdate` in poizvedbe, ki rastejo z velikostjo lestvice (`ListAttemptQuestions` na poskus).
- **Izvedljivost:** srednja; potrebuje dostop do baze in eno uro. Meja med podcenitvijo in precenitvijo je omejitev, ki je opisana zgoraj.
- **Utemeljitev praga:** 200 ms in vezava na vsak dogodek sledita dokumentirani zahtevi **[A]**.

### TB-2 – Odzivni čas strani `/quizzes` prek BFF (Time behaviour)

- **Namen:** oceniti odzivnost najpogostejše vstopne točke pri ciljni obremenitvi.
- **Formula:** `TB-2 = p95 trajanja HTTP zahtev` (k6 `http_req_duration`) v stabilni fazi z 50 VU; `delež napak zahtev = neuspele zahteve / vse poslane zahteve` (k6 `http_req_failed` in neuspela preverjanja).
- **Obremenitev:** profil iz naloge 4 (`ZK_NALOGE/ZK_naloga4/patrik/load_test_spec.md`): dvig 0 → 50 VU v 30 s, **stabilna faza** 50 VU 2 min, upad v 15 s; vsak VU izvede `GET /quizzes` in počaka 1 s. To obremenitev in prag 500 ms sem prevzel iz naloge 4; to je ekipni dogovor, ne dokumentirana zahteva. Stabilno fazo označim z oznako faze k6; zahteva pripada fazi, v kateri je bila poslana.
- **Primarni kriterij:** `p95 ≤ 500 ms` v stabilni fazi z 50 VU **[C]**. Za celoten tek (z dvigom in upadom) poročam `p95` ločeno kot dopolnilno statistiko, ki ne odloča.
- **Kriteriji napak (veljajo za vse poslane zahteve celotnega teka; napak ni dovoljeno izločiti):**
  1. **Napake HTTP zahtev:** za napako štejem odgovor, ki ni 200; preusmeritev na `/login`; časovno prekoračitev ali prekinjeno povezavo; odgovor brez pričakovanih kvizov. Kriterij: `delež napak zahtev < 1 %`. **[C]**
  2. **Prekinjene in izpuščene iteracije:** štejem ju ločeno od napak zahtev (k6 `iterations`, prekinjene iteracije, `dropped_iterations`). Kriterij: **0** prekinjenih in **0** izpuščenih iteracij v celotnem teku. **[C]**
  3. **Dosežena obremenitev:** 50 VU je dosežen in ohranjen celotno 2-minutno stabilno fazo; sicer je tek INVALID.
  Odzivni časi neuspešnih zahtev ostanejo v izračunu p95.
- **Pass/fail:** PASS, če v vsakem od 3 zaporednih tekov veljajo: primarni `p95 ≤ 500 ms` v stabilni fazi, kriterija napak 1 in 2 ter pogoj 3. FAIL, če katerikoli tek prekorači primarni prag ali kriterij napak. INVALID, če priprava ne uspe (npr. seja ni veljavna, Firebase nedosegljiv v pripravi), če okolje ni izolirano ali če se obremenitev ne doseže zaradi orodja.
- **Zunanja odvisnost:** BFF pri vsaki zahtevi kliče `verifySessionCookie(…, true)` v Firebase (`next/src/lib/auth/server-auth.ts`). Čas zunanje storitve bo tako del izmerjenega časa; merila se bo celotna verižna pot (kot v nalogi 4), ne samo Quizio. V nalogi 4 vsi VU uporabljajo isto sejo, kar ne odraža različnih uporabnikov. Neobvezna diagnostična meritev (ni potrebna za oceno): podpisane zahteve neposredno na Go API za ločitev Quizia od Firebase.
- **Orodja in podatki:** k6. Osnova je moja skripta `ZK_NALOGE/ZK_naloga4/ismar/load_test.js` (seja iz okoljske spremenljivke, oznake faz), ki jo **moram prilagoditi** (delam kopijo, izvirnika ne spreminjam): trenutno dovoljuje samo `http://localhost:3000` ali `http://127.0.0.1:3000`, cilja `/api/proxy/categories` in izvaja skok na 20 VU. Prilagojena skripta mora dovoliti **samo izolirano lokalno merilno okolje** (točen izvor frontenda izolirane postavitve, npr. `http://localhost:3001`; vsak drug naslov ali vrata prekinejo tek pred obremenitvijo), pred tekom preveriti, da je okolje izolirano (kot `checkEnvironment`), ter uporabiti URL `/quizzes` in profil iz Patrikove specifikacije. Seed 10 objavljenih kvizov po načrtu Patrikovega `seed.sql` izvedem **samo** v izolirani bazi. Patrikovih `npm run purge` in `test:load` ne bom uporabil, ker brišeta podatke.
- **Relevantnost:** p95 odzivnega časa pod nadzorovano obremenitvijo je običajna operacionalizacija časovnega obnašanja.
- **Izvedljivost:** visoka; k6 sem že uporabil. Rezultat velja za lokalni stroj, kjer k6 in aplikacija delita vire (pesimistična ocena).
- **Utemeljitev praga:** v dokumentaciji ni številčne zahteve za odzivni čas. Prag je **[C]**, utemeljen z nalogo 4. Za informacijo: Patrikova izvedba iz oktobra 2026 je dala p95 961 ms in je zato neuspešna; to ni vnaprejšnja predpostavka za novo meritev.

### CA-1 – Zmogljivost ob sočasnih zaključkih (Capacity)

- **Namen:** preveriti, da sistem pri ciljnih 50 sočasnih uporabnikih ostane pravilen in odziven (NFR-08, QS-01).
- **Ločitev pojmov:** *sočasni uporabniki* so 50 različnih uporabnikov z aktivnim poskusom v istem kvizu. *Sočasne zahteve* so zahteve `finish`, poslane v oknu 1 s; zato je hkrati lahko do 50 zahtev, ne pa nujno 50 uporabnikov v nenehni interakciji.
- **Postopek:** 50 uporabnikov (vstavljenih v izolirano bazo) začne poskus in odgovori; nato vseh 50 pošlje `finish` znotraj 1 s. Zahteve gredo podpisane neposredno na Go (identiteta uporabnika v glavah), ker 50 Firebase računov ni smiselno; zato ta metrika **ne** meri obremenitve BFF in Firebase (to pokriva TB-2). Tri ponovitve, vsaka z novim kvizom.
- **Formula in enote:** `uspešnost = uspešni zaključki / 50` (%); `V` = število kršitev podatkov (celo število); `p95` odzivnega časa zahtev `finish` (ms); `N` = število sočasnih uporabnikov.
- **Kriteriji pri N = 50 (vsi morajo veljati v vseh 3 ponovitvah):**
  1. **Delež uspešnih zaključkov = 100 %:** vseh 50 zahtev `finish` vrne 200 in ima v bazi nastavljen `time_taken`. **[B]** (izpeljano iz NFR-08: sistem mora sočasne zaključke obravnavati brez napak).
  2. **Pravilnost podatkov, kršitve `V = 0`:** število vrstic lestvice = 50; brez podvojenih uporabnikov; točke vsake vrstice enake neodvisnemu pričakovanemu rezultatu (kot FC-1); pravilen vrstni red; zadnje SSE stanje se ujema z bazo v 2 s po zadnjem zaključku. **[B]** (NFR-08: brez poškodbe podatkov lestvice).
  3. **Odzivni čas zaključka:** `p95` časa odgovora na `POST finish` ≤ 1000 ms (50 vrednosti na ponovitev). **[C]** (kriterij potrdil avtor naloge). Utemeljitev: `finish` je enkratno dejanje, ki se ob sočasnem naletu izvede ob hkratnem izračunu lestvice; dovolim dvakratnik ciljne vrednosti za stalno obremenitev (500 ms) kot moj projektni predlog. V dokumentaciji take številke ni.
  4. **Cilj zmogljivosti:** N = 50 sočasnih uporabnikov. **[C]** (potrdil avtor naloge; naloga 4 uporablja 50 VU kot pričakovano obremenitev; dokumentacija navaja samo »many concurrent users«).
- **Diagnostične ravni (ne vplivajo na odločitev):** N = 25 (če 50 ne uspe) in N = 100. Rezultate poročam kot »najvišja preizkušena raven, ki je izpolnila kriterije«. **Ne trdim, da sem določil absolutno največjo zmogljivost**, ker preizkusim samo diskretne ravni.
- **Pass/fail:** PASS, če so pri N = 50 izpolnjeni kriteriji 1–3 v vseh ponovitvah. FAIL, če kateri ni. INVALID, če se uporabniki niso uspeli ustvariti ali je okolje med tekom odpovedalo.
- **Orodja in podatki:** Node ali k6 z lastnim podpisom HMAC, `pg`, `docker stats` za informacijo.
- **Datoteke:** `attempts/finish_attempt.go`, `quizzes/leaderboard_hub.go`, `migrations/000004_leaderboard_notify.up.sql`, `docker-compose.yml`.
- **Relevantnost:** preverja pravilnost in odzivnost pri ciljnem številu uporabnikov, kar ustreza zmogljivosti (največje meje parametra v primerjavi z zahtevami).
- **Izvedljivost:** srednja; vse teče na enem stroju. Omejitev: neposredni klici Go pomenijo, da pot prek BFF ni obremenjena.

### AU-1 – Pristnost zahtev BFF→Go (Authenticity)

- **Ločitev:** metrika preverja pristnost **zahtev med BFF in Go** (HMAC-SHA256 podpis, časovni žig, NFR-01). **Ne** preverja avtentikacije končnih uporabnikov (Firebase seja, preverjanje piškotka v BFF); ta ni predmet nobene od sedmih metrik.
- **Formula:** `AU-1 = R / T`; `T` = število negativnih primerov, `R` = število zavrnjenih z 401 brez spremembe stanja baze. Enota: razmerje (%).
- **Predpogoj izvora zahtev:** `IntegrityMiddleware` preskoči preverjanje za zahteve, ki jih vidi kot prihajajoče z `127.0.0.1` (moj unit test iz naloge 2 to beleži kot zasnovano vedenje). Če Go teče neposredno na gostitelju (kot v moji postavitvi iz naloge 5, vrata 18081), bi zahteve iz istega računalnika v `localhost` zaobšle preverjanje in bi bili vsi negativni primeri neveljavni. Zato morajo zahteve do Go priti z naslova, ki ni povratni (loopback) (npr. na neloopback naslov gostitelja ali iz Docker omrežja). Če ni mogoče zagotoviti izvora, ki ni `127.0.0.1`, je AU-1 INVALID, ne PASS.
- **Negativni primeri (T = 10):** manjka `X-Signature`; manjka `X-Timestamp`; `X-Timestamp` ni število; podpis ni šestnajstiški; podpis z napačno skrivnostjo; telo spremenjeno po podpisu; pot ali poizvedba spremenjena po podpisu; identitetna glava spremenjena po podpisu (`X-User-Id` ali `X-User-IsAdmin`); časovni žig 12 s v preteklosti; časovni žig 12 s v prihodnosti.
- **Pozitivne kontrole (morajo vrniti 2xx):** pravilno podpisana zahteva; žig 8 s v preteklosti; žig 8 s v prihodnosti. Mejo 10 s namenoma ne preizkušam na meji, da se izognem odvisnosti od jitterja; 8 s in 12 s sta jasno znotraj in zunaj.
- **Prag:** `AU-1 = 100 %` in vse pozitivne kontrole uspešne. Meja 10 s je **[A]** (NFR-01, QS-02); zahteva po 100 % zavrnitvi je **[B]** (NFR-01: zahteve morajo biti preverjene).
- **Pass/fail:** PASS, če `R = T` in vse kontrole uspejo. FAIL, če je sprejet kateri koli negativni primer. INVALID, če katera pozitivna kontrola ne uspe (test ni veljaven) ali če je cilj napačen.
- **Postopek:** zahteve pošiljam neposredno na lokalni Go API izolirane postavitve; izbran spreminjajoči endpoint je neškodljiv (npr. `PATCH /api/users/me/display-name`), stanje baze primerjam pred in po.
- **Orodja in podatki:** Node skripta z `applyHmacHeaders`; skrivnost HMAC preberem iz lokalne, v git neprijavljene datoteke `backend/.env` in je ne izpišem.
- **Datoteke:** `backend/internal/httpapi/IntegrityMiddleware.go`, `router.go`, `next/src/lib/api/request-integrity.ts`.
- **Obstoječe delo (moje):** unit testi v `ZK_NALOGE/ZK-naloga2/ismar/integrity_middleware_test.go` (15 primerov na ravni middleware) in šest mutacij iz naloge 2 (`test-evidence/`); AU-1 ne ponavlja unit testov, ampak jih razširja na delujoč strežnik. Omarjev OMR-FT-01 vsebuje neposreden nepodpisan klic na backend.
- **Relevantnost:** zavrnitev ponarejenih zahtev je neposredno dokaz, da zahteve izvirajo od BFF (identiteta vira zahteve).
- **Izvedljivost:** visoka; samo lokalno.
- **Utemeljitev praga:** 10 s je dokumentirano; 100 % je pričakovana posledica trdnega varnostnega mehanizma, vendar je število moje (izpeljano).
- **Nepotrjeno opažanje (ni del AU-1):** moj unit test v nalogi 2 beleži, da middleware preskoči preverjanje za zahteve z naslovom `127.0.0.1`, in v `router.go` (vrstice 24–26) teče `middleware.RealIP` pred `IntegrityMiddleware`. **Nisem preveril**, ali lahko odjemalec s tem ravnanjem vpliva na izjemo. To je samo motiv za možen prihodnji preizkusni scenarij, ne potrjena ranljivost in ni vključen v formulo. Posledica: PASS metrike AU-1 tega scenarija ne izključuje.
- **Znana omejitev zasnove:** ponovitev zahteve znotraj 10 s ni preprečena; dokumentacija zahteva samo zavrnitev po 10 s, zato to ne spada med negativne primere.

### IN-1 – Uveljavljanje avtorizacije pri spreminjajočih operacijah (Integrity)

- **Namen:** preveriti, da nepooblaščen akter ne more spreminjati podatkov, rezerviranih za administratorja (NFR-02). V obsegu so samo operacije, ki spreminjajo stanje; branje administratorskih podatkov bi bilo zaupnost (Confidentiality) in ni predmet naloge.
- **Operacije:** izpeljane iz `backend/internal/httpapi/*/routes.go` in iz preverjanj `claims.IsAdmin` v handlerjih (ne iz regularnih izrazov v BFF): `POST /api/quizzes`, `PUT /api/quizzes/{id}`, `DELETE /api/quizzes/{id}`, `PATCH …/publish`, `PATCH …/archive`, `POST …/questions`, `PUT /api/questions/{id}`, `DELETE /api/questions/{id}`, `PATCH /api/users/{id}/role` (9 operacij) ter BFF-pot `/api/admin/users/role`. Seznam potrdim ob zasnovi postopka.
- **Veljavne kombinacije akter / vmesnik (ne kartezični produkt):**
  | Oznaka | Vmesnik | Akter | Pričakovano |
  |---|---|---|---|
  | K1 | BFF | brez seje | 401 |
  | K2 | BFF | navaden uporabnik | 403 |
  | K3 | Go, veljaven podpis | identiteta navadnega uporabnika (`X-User-IsAdmin=false`) | 403 |
  | K4 | Go, veljaven podpis | brez identitetnih glav | 401 |
  Za devet operacij Go velja K1–K4; za BFF-pot `/api/admin/users/role` samo K1 in K2 (v Go ne obstaja). Skupaj `T = 9·4 + 2 = 38`; končni T in pričakovani kodi za BFF-pot `/api/admin/users/role` določim, ko preberem njeno kodo do konca in potrdim seznam.
- **Pozitivne kontrole:** isto operacijo izvede administrator prek BFF in prek podpisane zahteve z `X-User-IsAdmin=true` na lastnih testnih objektih; pričakovan je 2xx. Brez uspešnih kontrol meritev ni veljavna.
- **Formula in enota:** `IN-1 = R / T` (razmerje, %); `R` = število negativnih kombinacij s pričakovano kodo, **in** brez spremembe zadevnih vrstic v bazi (zgoščena vrednost vrstic pred/po).
- **Prag:** `IN-1 = 100 %` **[B]** (NFR-02 zahteva, da neadministratorji ne morejo izvajati teh dejanj).
- **Pass/fail:** PASS, če `R = T` in vse pozitivne kontrole uspejo. FAIL, če je sprejeta ali stransko-učinkovita katera koli negativna zahteva ali je koda napačna. INVALID, če kontrola ne uspe.
- **Orodja in podatki:** Playwright z ločenima kontekstoma (administrator, uporabnik) in Node `fetch` s podpisom; `pg` za primerjavo stanja; namenska računa iz naloge 5.
- **Datoteke:** `next/src/app/api/proxy/[...path]/route.ts` (`adminRules`), `backend/internal/httpapi/quizzes/publish_quiz.go`, `users/update_role.go`, `next/src/app/api/admin/users/role/route.ts`.
- **Obstoječe delo:** moj `testing/functional_testing/ismar/support.ts` (ločeni seji, podpisane zahteve, preverjanje izolacije); Omarjev OMR-FT-01 (RBAC prek BFF, nespremenjenost baze) kot predloga za matriko, ki jo tu opišem sistematično in razširim na Go vmesnik.
- **Relevantnost:** zavrnjen poskus spremembe in nespremenjeno stanje baze neposredno kažeta zaščito podatkov pred nepooblaščeno spremembo.
- **Izvedljivost:** visoka. Opomba o dokumentaciji: `features.md` NFR-02 govori o RBAC v BFF, SAD NFR-02 o zaupanju identitetnim glavam samo od BFF. Metriki IN-1 in AU-1 skupaj pokrivata obe formulaciji.
- **Utemeljitev praga:** kvalitativna zahteva je dokumentirana; 100 % je izpeljano **[B]**.

## 6. Kritična validacija – skupni pregled

| Metrika | Meri res podkarakteristiko? | Izvedljiva na Quiziu? | Prag |
|---|---|---|---|
| FC-1 | da, neposredna primerjava z neodvisnim rezultatom | da (moja infrastruktura) | [C], utemeljen z determinističnostjo |
| FC-2 | da, strežniška referenca in mejni primeri | da | [B] |
| TB-1 | da, a zgornja/spodnja meja zaradi nedostopnega trenutka commita | srednje | [A] |
| TB-2 | delno: vključuje Firebase in lokalni stroj | da | [C], iz naloge 4 |
| CA-1 | da za pravilnost; ne meri BFF ob obremenitvi | srednje | N [C]; ostalo [B]/[C] |
| AU-1 | da, za pristnost zahtev BFF→Go | da | meja [A], delež [B] |
| IN-1 | da, za spreminjajoče operacije | da | [B] |

## 7. Načrt merjenja (aktivnost 3)

### 7.1 Okolje in ponovljivost

Vse meritve potekajo **izključno lokalno** na izolirani postavitvi: namenska baza `quizio_ismar_e2e`, Go na vratih 18081, frontend na 3001 (kot v nalogi 5, `ZK_NALOGE/ZK_naloga5/ismar/README.md`). **Ne uporabljam** skupne baze (`appdb`), produkcije ali Azure, in **ne zaženem** `testing/purge.sql` ali Patrikovih seed/purge skript.

- Pred vsakim tekom `checkEnvironment` iz `testing/functional_testing/ismar/support.ts` preveri ime baze, vrata in ujemanje skrivnosti HMAC; testi se ustavijo, če okolje ni pravilno.
- Dedikirana testna računa (administrator, uporabnik) iz naloge 5 ter dodatni uporabniki kot vrstice v izolirani bazi (brez Firebase računov).
- Gesla in sejne piškotke berem iz lokalnih, v git neprijavljenih datotek `.env` ali okoljskih spremenljivk; ne pišem jih v poročilo, dnevnike ali pogovor. Playwrightovih sledi z morebitnimi sejami ne objavljam.
- Pred meritvami zabeležim: commit (`git rev-parse HEAD`), OS, CPU, RAM, različice Node, Go, Docker, k6, Playwright, stanje migracij (različica 4) in da ni drugega bremena na računalniku.
- Testni podatki imajo predpono `N7-Ismar`; čiščenje se nanaša samo na to predpono v izolirani bazi.
- Ponovitve: FC-2, TB-2 in CA-1 po 3 teki; TB-1 po 50 dogodkov na raven. Pragov po ogledu rezultatov ne spreminjam.

### 7.2 Orodja

Playwright (`testing/functional_testing/ismar/`), k6 (prilagojena kopija `ZK_NALOGE/ZK_naloga4/ismar/load_test.js`, glej TB-2), Node z `pg` in `applyHmacHeaders`, `docker stats`, Docker Compose. Novih orodij ne vpeljujem; skripte, ki jih bo treba napisati (AU-1, IN-1, TB-1, CA-1), bodo uporabljale isti podpis in iste zaščite.

### 7.3 Moje delo in delo soavtorjev

| Vir | Avtor | Uporaba |
|---|---|---|
| `testing/functional_testing/ismar/*`, ISM-FT-01..03, `errors.spec.ts` | Ismar | FC-1, FC-2, IN-1 (okolje, podpisane zahteve, UI scenariji) |
| `ZK_naloga2/ismar/` (scoring, integrity, publish lock) in poskus mutacije iz naloge 5 | Ismar | FC-1, AU-1 (primeri, dokaz občutljivosti testov) |
| `ZK_naloga4/ismar/load_test.js` | Ismar | TB-2 (zaščita, seja, oznake) |
| `ZK_naloga4/patrik/load_test_spec.md`, `testing/system_testing/` | soavtor (naloga 4) | TB-2 (profil 50 VU, prag 500 ms, seed po načrtu) |
| `ZK_naloga3/omar/` OMR-FT-01..03, `ZK_naloga4/omar/` | soavtor (naloge 3 in 4) | predloge za IN-1, FC-2, TB-1; ne kopiram jih |

## 8. Omejitve in predpostavke

- Ta dokument ni izvedba: meritve še niso izvedene, zato ni rezultatov in ni dokazov skladnosti. PASS bi pomenil samo, da je izbrani obseg izpolnil izbrane kriterije.
- Pragovi [C] so moj predlog za potrebe naloge in niso zahteve projekta ali standarda.
- TB-1 bo merila čas od zaključka do prejema na lokalnem stroju in bo zaradi nedostopnega trenutka commita uporabljala zgornjo in spodnjo mejo; neodločen primer bo INVALID.
- TB-2 bo vsebovala čas zunanje storitve Firebase; vsi VU bodo uporabljali isto sejo; k6 in aplikacija bosta delila stroj.
- CA-1 bo uporabljala neposredne podpisane klice na Go, zato ne bo merila BFF in Firebase pod obremenitvijo; preizkušene bodo samo diskretne ravni.
- Pravilnost UI bo preverjena na eni decimalki in samo v Chromiumu (Firefox napake iz naloge 6 ta metrika ne bo pokrivala).
- Standarda ISO/IEC 25010:2023 in ISO/IEC 25040:2024 sta potrjena prek uradnih strani ISO (viri 1 in 2). Celotnega besedila standardov (plačljivega) nisem uporabljal; definicij ne povzemam dobesedno.
- AU-1 zahteva izvor zahtev, ki ni `127.0.0.1` (glej AU-1), sicer je meritev INVALID.
- Nepotrjeno opažanje o izjemi za `127.0.0.1` (razdelek AU-1) ni del ocene.
- Ostale metrike (npr. zanesljivost, zaupnost) in funkcionalna popolnost v obseg niso vključene.

## 9. Viri

1. ISO/IEC 25040:2024, Quality evaluation framework (SQuaRE): https://www.iso.org/standard/83467.html
2. ISO/IEC 25010:2023, Product quality model (SQuaRE): https://www.iso.org/standard/78176.html
3. Povzetek modela ISO/IEC 25010 – karakteristike in podkarakteristike (sekundarni vir, portal iso25000.com): https://iso25000.com/index.php/en/iso-25000-portal/22-english/iso-iec-25010
4. Povzetek aktivnosti ISO/IEC 25040 (sekundarni vir, portal iso25000.com): https://iso25000.com/index.php/en/iso-25000-portal/23-english/iso-iec-25040
5. Interna dokumentacija projekta: `docs/features.md`, `docs/ARCHITECTURE.md`, `docs/Quizio_SAD.docx`.
6. Prejšnje naloge ZK: `ZK_NALOGE/ZK_naloga2`–`ZK_naloga6` (mape `ismar`, `omar`, `patrik`).
