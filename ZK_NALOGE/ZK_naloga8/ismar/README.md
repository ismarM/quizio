# Naloga 8 – Ismar: oddaja in ponovljivost

- [Glavno poročilo](POROCILO.md) in [tehnična priloga](PRILOGA_METODOLOGIJA.md).
- [Kazalo dokazil](dokazila/README.md), [neodvisna revizija](dokazila/review/verification.json).
- [Dejanski pogovor](POGOVOR_Z_AGENTOM.md) in v njem navedene omejitve izvoza.
- [Nespremenjeni predrevizijski arhiv](arhiv_pred_revizijo/POROCILO.md).

## Predpogoji

Ukaze izvajam iz korena repozitorija, razen kjer je izrecno navedeno drugače.
Potrebujem Node 24 (neposredni uvoz TypeScript podpisa HMAC), Go skladen z `backend/go.mod`,
Docker s PostgreSQL 16, k6, Python 3 (samo standardna knjižnica) in Chromium za Playwright.
Odvisnosti namestim iz obstoječih lock datotek:

```sh
npm ci --prefix next --no-audit --no-fund
npm ci --prefix testing/functional_testing --no-audit --no-fund
```

Chromium namestim iz imenika `testing/functional_testing` z `npx playwright install chromium`.
Za produkcijski frontend v imeniku `next` enkrat izvedem `npm run build`. Pred urejanjem
frontenda upoštevam lokalna pravila dokumentacije Next.js; za te meritve izvorne kode ne spreminjam.

Potrebujem obstoječe zasebne, Git-ignorirane konfiguracije iz Naloge 5: `backend/.env`,
`next/.env.local`, `testing/functional_testing/ismar/.env`. Gesel ali sej ne vnašam v ukaze,
pogovor, poročilo ali Git. Namenska računa N5 v Firebase `quizio-4d0c9` že obstajata.
Orodja ne ustvarjajo novih Firebase računov in ne spreminjajo ponudnikov prijave. Normalna
prijava prek aplikacije uskladi zahtevke samo namenskega testnega računa.

Zaženem samo lokalni PostgreSQL (`docker start quizio-postgres-1`, če uporabljam postavitev Naloge 5).
Baza `quizio_ismar_e2e`, pripravljena namenska uporabnika in migracija 4 morajo že obstajati;
za prvo pripravo sledim navodilom Naloge 5. Celotnega Compose, skupne baze, `appdb`, Azure,
privzetih testnih konfiguracij in purge skript ne uporabljam.

## Dovoljena profila

| N8_PROFILE | Baza na localhost:5432 | Go | Frontend |
|---|---|---|---|
| `original` (privzeto) | `quizio_ismar_e2e` | 18081 | http://localhost:3001 |
| `clean` (samo TB-2) | `quizio_ismar_n8_clean` | 18082 | http://localhost:3002 |

`serve.mjs` prebere in preveri zasebne konfiguracije ter izrecno nastavi ciljno bazo, vrata,
HMAC in pri Go `TZ=UTC`; spremenljivke lupine zato ne morejo potiho prepisati DB nastavitev.
`run.mjs` preveri še dejansko ime baze, migracije, namenski vlogi, identiteto iz živega Go in
identiteto prek živega BFF. Neposredni Go uporablja lokalni neloopback naslov docker0, sicer
lokalno omrežno kartico. Poljubnih zunanjih naslovov ali imen baz ni mogoče podati.

## Ponovitev prvotnih meritev

V ločenih terminalih zaženem (če ista pravilno nastavljena procesa še ne tečeta):

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/serve.mjs original go
```

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/serve.mjs original next
```

Meritve izvajam zaporedno, brez drugih benchmarkov. Za shranjevanje surovih odzivov in stanj:

```sh
N8_CAPTURE_RAW=1 node ZK_NALOGE/ZK_naloga8/ismar/skripte/run.mjs FC-1 FC-2 AU-1 IN-1 CA-1 TB-1
```

Rezultati gredo v novo mapo `dokazila/runs/N7-Ismar-<čas>/`, katere pot se izpiše. Pri novih zagonih se v podmapo `source/` samodejno shrani tudi uporabljena merilna koda.
Lahko izberem `N8_OUTPUT=review/moj-nov-tek`; dovoljena je samo imenovana podmapa `review/` ali
`runs/`. **Neprazna mapa se zavrne**, zato ponovitev ne prepiše starih dokazil. Za en sam
preizkus navedem le njegov ID. Napaka med posamezno meritvijo zapiše INVALID in nastavi izhodno kodo 2; zavrnjena priprava
ali neveljaven profil se konča z neničelno kodo (praviloma 1). Veljavno izmerjen FAIL ni
napaka priprave, zato je koda procesa lahko 0: odločitev vedno preberem iz JSON. Predpone `N7-Ismar-*` ohranjam iz specifikacije.

Prvotni TB-1 zahteva odsotnost dodatnega merilnega sprožilca in izvede 3 × 50 vzorcev pri
začetnih velikostih 10, 50 in 100. Če je odločljiv, je primaren tudi, kadar je FAIL. Če je
neodločen, rezultat ohranim. Za dokumentirano dodatno metodo uporabim nov izhodni imenik in
`run.mjs TB-1-refined`. To ni ponavljanje do uspeha in ne spreminja meje 200 ms. `observer.sql`
se uporabi samo v preverjeni namenski bazi in odstrani v `finally`. Po prisilni prekinitvi
preverim ter odstranim samo dodatni objekt `n8_ismar_precommit_observer`, ne aplikacijskega sprožilca.

## TB-2 v novi bazi z natančnim semenom

Enkrat, samo če baza `quizio_ismar_n8_clean` še ne obstaja:

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/prepare-clean.mjs
```

Skripta ustvari novo bazo in izvede migracije. Pred semenom preveri, da je prazna, odstrani
TRUNCATE iz izvirne datoteke `testing/system_testing/seed/seed.sql` in nadomesti samo e-pošto
običajnega uporabnika z namensko Ismarjevo. Ostanejo 2 uporabnika, 10 kvizov, 30 vprašanj,
120 odgovorov in 0 poskusov. Že obstoječe baze nikoli ne briše ali ponovno zaseje.
Če je priprava prekinjena, najprej bralno preverim stanje; ne izvajam samodejnega čiščenja.
`audit-clean-setup.mjs` je zapis bralnega dokončanja prve priprave ob reviziji, ne običajen ukaz za seed.

V ločenih terminalih:

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/serve.mjs clean go
```

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/serve.mjs clean next
```

Nato:

```sh
N8_PROFILE=clean node ZK_NALOGE/ZK_naloga8/ismar/skripte/run.mjs TB-2
```

`clean` je dovoljen samo za TB-2 in ne dodaja kvizov. Preveri natančno seme ter ga med tremi
teki ne spreminja. Veljajo 30 s dviga, 120 s stabilno pri 50 VU, 15 s upada, 1 s premora na VU.
Primarni p95 je po dejanski Nalogi 7 za stabilno fazo; p95 celotnega bremena se ohrani ločeno.
Vse napake ostanejo v porazdelitvah. Piškotek gre samo v okolje procesa k6. `load_test.js`
ni samostojen nadomestek za predhodna varovala `run.mjs`.

Po koncu lahko z `capture-clean-after.mjs` bralno preverim novo bazo; opozorilo: ta pripravljena
pomožna skripta zapisuje popis v konkretno revizijsko mapo oddaje, zato pri novih meritvah
izberem novo pot in ne prepisujem oddanih dokazil. Enako `audit-fixtures.mjs` zajame ohranjene
vrstice za konkretne meritve oddaje. Seme se ne spreminja, nobene baze ne čistim.

## Neodvisno preverjanje oddanih dokazil

```sh
python3 ZK_NALOGE/ZK_naloga8/ismar/skripte/audit.py
python3 ZK_NALOGE/ZK_naloga8/ismar/skripte/report.py
```

Ta ukaza bereta konkretne, fiksno izbrane dokaze te oddaje (`review/original`, `review/clean`
in ohranjeni natančnejši TB-1), ne zadnjega poljubnega teka. Audit ne uvaža JS merilnika ali
aplikacijskega točkovanja. P95 ponovno izračuna iz vseh stisnjenih vzorcev k6, preveri stanja,
časovne intervale, ponovitve in odločitve. Poročilo generira iz revizijskega zapisa. Za novo
presojo moram izrecno izbrati njena dokazila; starih ne zamenjam tiho z novejšimi.

`SHA256SUMS` preverja vsebino datotek oddaje (iz imenika `ismar`: `sha256sum -c SHA256SUMS`).
Pri ponovitvah, ki ustvarijo nove datoteke, se manifest sam ne posodobi. Podpisov, piškotkov,
gesel in Playwrightovih sejnih sledi ni v javnih dokazilih.

## Prispevki in omejitve

Podpis neposredno ponovno uporabim iz `next/src/lib/api/request-integrity.ts`. Varovala in prijavo
prilagodim iz svojega `testing/functional_testing/ismar/support.ts`; FC-1 razširi ISM-FT-02.
K6 je kopija moje skripte iz Naloge 4; profil in natančno seme sta Patrikov prispevek. Njegovih
starih meritev ne štejem kot nove svoje meritve. Model in kriteriji so moja Naloga 7.
Python revizija je neodvisna izvedba računanja istega asistenta, ne druga oseba ali laboratorij.
