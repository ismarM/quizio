# Naloga 8 – Ismar

Poročilo: [POROCILO.md](POROCILO.md). Meritve se nanašajo na različico, navedeno v poročilu,
in na izolirano lokalno postavitev. Rezultat presoje ni trditev o celoviti skladnosti s standardom ISO.

## Ponovitev

Potrebujem Node 24, Go, Docker/PostgreSQL 16, k6, odvisnosti iz obeh `package-lock.json`
(`next` in `testing/functional_testing`) ter nameščen Chromium za Playwright.
Iz Naloge 5 ponovno uporabim lokalne, Git-ignorirane datoteke `backend/.env`,
`next/.env.local` in `testing/functional_testing/ismar/.env`. Gesel in sej ne dodajam v Git.

Dovoljeni cilji: PostgreSQL `localhost:5432`, baza `quizio_ismar_e2e` (migracija 4),
Go `:18081`, frontend `http://localhost:3001`, obstoječa namenska računa N5 v Firebase
`quizio-4d0c9`. `common.mjs` preveri datoteke, dejansko bazo, vlogi in odziv živega Go API-ja.
Za neposredni Go uporablja lokalni naslov `docker0`, če obstaja, sicer drugo lokalno
neloopback povezavo. Naslov nikoli ne prihaja iz poljubne zunanje spremenljivke.

Zaženem samo PostgreSQL iz obstoječe lokalne postavitve, ne vseh storitev Compose.
Če baza/računa še ne obstajata, sledim pripravi iz Naloge 5; teh skript ne uporabljam
za samodejno ustvarjanje Firebase računov, spremembo nastavitev projekta ali migriranje skupne baze.

V terminalu iz `backend/`:

```sh
TZ=UTC go run ./cmd/server
```

V terminalu iz `next/`:

```sh
npm ci --no-audit --no-fund
npm run build
npm run start -- --port 3001
```

Iz korena repozitorija (meritve zaporedno, brez drugih testov ali obremenitev):

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/run.mjs AU-1 FC-1 FC-2 IN-1 TB-1 CA-1 TB-2
```

`TB-1` izvede izvorno metodo iz Naloge 7. Če je rezultat zaradi preširoke zgornje
meje neodločen, shranim njegov JSON pod drugim imenom in izvedem natančnejšo metodo:

```sh
node ZK_NALOGE/ZK_naloga8/ismar/skripte/run.mjs TB-1-refined
```

To je ista metrika s pragom 200 ms. Začasni opazovalni sprožilec iz `observer.sql`
se ustvari samo v preverjeni testni bazi in odstrani v `finally`. Ne spreminja podatkov
ali obstoječega sprožilca aplikacije. Če je proces prisilno ubit, preverim in odstranim
samo `n8_ismar_precommit_observer`, ne drugih objektov. Običajna izvedba zapiše dokaz odstranitve.

K6 zaganjam prek `run.mjs TB-2`, ki najprej preveri izolacijo, pripravi 10 lastnih kvizov
in se prijavi z obstoječim namenskim računom. Piškotek se prenese samo v okolju otroškega
procesa. `load_test.js` ne vsebuje piškotka in nima oddaljenega privzetega cilja.
Profil je 30 s dviga, 120 s pri 50 VU in 15 s upada. Trije teki so obvezni.
Zagon samo enega dela: `run.mjs FC-2`, `run.mjs IN-1` itd.

Skripte ustvarijo le označene podatke `N7-Ismar-*` v izolirani bazi. Predpono ohranjam
iz specifikacije Naloge 7. Podatkov prejšnjih nalog ne čistijo. Rezultati z istim imenom
se ob ponovitvi prepišejo; pred ponovitvijo jih arhiviram. Surovi k6 vzorci se po teku
stisnejo v `.json.gz`; berem jih lahko z `gzip -dc` ali Pythonovim modulom `gzip`.

## Izvor kode

Podpis HMAC neposredno ponovno uporabim iz `next/src/lib/api/request-integrity.ts`.
Varovala, namenski vlogi in prijavo prilagodim iz svojega
`testing/functional_testing/ismar/support.ts` za samostojen Node merilnik; prvotnih
scenarijev in njihovega setupa ne zaganjam. FC-1 vsebuje tudi pričakovanja ISM-FT-02.
K6 skripta je prilagojena kopija moje skripte iz Naloge 4; profil 50 VU je ekipna
specifikacija iz Patrikovega dela. Drugih avtorjev rezultatov ne štejem kot nove meritve.

`dokazila/` vsebuje dejanske rezultate. Datoteke `*-error.json` in
`TB1-initial-interrupted.json` so začetni neveljavni oziroma prekinjeni teki;
končno presojo in njihovo obravnavo določa poročilo. Skripte ne popravljajo aplikacije.
