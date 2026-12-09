# Quizio – Poročilo o presoji kakovosti (Naloga 8)

**Izvajalec** Omar Ždralović  
**Datum** 9. december 2026  
**Različica Quizio** `d00a03bad8de449c04dfa47d58d24e145811ec45`

## Namen in obseg

Iz [specifikacije Naloge 7](../../ZK_naloga7/omar/POROCILO.md) smo izbrali po eno podkarakteristiko na karakteristiko. Preverili smo, ali ima osem osnovnih funkcionalnih sklopov implementacijo in testni primer, ali se je mogoče vrniti k shranjenemu poskusu ter koliko zahtev za seznam kategorij pod določenimi pogoji sprejme lokalni Quizio. Za oceno vsake karakteristike smo uporabili razred njene izbrane metrike. Mejne vrednosti smo prevzeli iz Naloge 7.

## M01 – Funkcionalna popolnost

Za vsak vnaprej določen sklop smo v izvorni kodi našli implementacijo in pregledali pripadajoči obstoječi test. `rg` je v izpis zapisal datoteke in številke vrstic za vse sledi.

| Sklop | Implementacija | Preverljiv testni primer |
|---|---|---|
| Prijava in seja | Prijavni obrazec in ustvarjanje sejnega piškotka | TC-01-04, prijava v novem kontekstu in prikaz shranjenih nastavitev |
| Brskanje in podrobnosti | Strani s seznamom kvizov in podrobnostmi | OMR-FT-02, iskanje in odprtje kviza v postopku `startQuiz` |
| Skrbniško upravljanje | Go postopka za ustvarjanje in objavo kviza | TC-02-02 in ISM-FT-01, ustvarjanje osnutka in objava za uporabnike |
| Sestavljanje vprašanj | Zapis vprašanj in odgovorov ob ustvarjanju kviza | TC-02-03, ustvari več vprašanj in preveri shranjene vrednosti |
| Reševanje in odgovori | `UpdateAttemptStatus` shrani odgovor v bazo | OMR-FT-02 iz Naloge 6, preveri shranjeni odgovor po osvežitvi |
| Zaključek in rezultat | `FinishAttempt` sestavi rezultat | ISM-FT-02 za ročni zaključek in OMR-FT-02 za iztek časa |
| Zgodovina in nastavitve | Uporabniška nadzorna plošča bere oddane poskuse, API shrani nastavitve | TC-03-01 za zgodovino in TC-01-02 za nastavitev teme |
| Lestvica | Go strežnik posreduje posodobitve lestvice prek SSE | OMR-FT-03, po oddaji preveri uporabnikovo vrstico brez osvežitve |

Izračun je `100 × 8 / 8 = 100 %`. S tem smo dosegli prag 100 %. **Funkcionalna ustreznost je v obsegu funkcionalne popolnosti ustrezna.** Metrika preverja sledljivost izbranih funkcij. Rezultati izvajanja navedenih testov in pravilnost vseh funkcij so zunaj obsega M01. [Izpis pregleda](dokazila/M01-pregled.txt) · [Merilni skript](meritev-m01.ps1).

## M05 – Obnovljivost

V Chromiumu smo za vsako od desetih ponovitev na namenskem kvizu shranili odgovor na prvo vprašanje in zaprli zavihek. V novem zavihku iste prijavljene seje smo odprli poskus. S časovnikom `performance.now()` smo izmerili čas od začetka navigacije do prikaza naslednjega vprašanja. Nato smo prek API-ja potrdili identiteto poskusa in shranjenega odgovora ter na prvem vprašanju preverili, da je bil odgovor v vmesniku še vedno označen. Vzorec vključuje deset ločenih poskusov istega uporabnika.

Uspešnih je bilo **10 od 10 obnovitev**. Časi do prikaza naslednjega vprašanja so bili med **0,712 s in 1,541 s**. V vseh ponovitvah sta se ujemala ID poskusa in shranjeni odgovor, ki je ostal označen tudi v vmesniku. Izračun je `100 × 10 / 10 = 100 %`. S tem smo dosegli prag 90 % uspešnih obnovitev v največ 10 s. **Zanesljivost je v obsegu obnovljivosti poskusa po zaprtju zavihka ustrezna.** [Izpis Playwrighta](dokazila/M05-playwright.txt) · [Časi in preverjanja vseh ponovitev](dokazila/M05-playwright.json).

## M07 – Zmogljivost

Autocannon je z veljavno sejo pošiljal `GET http://localhost:3000/api/proxy/categories` skozi Next.js BFF do Go API-ja in PostgreSQL. Uporabili smo eno povezavo za vsako ciljno zahtevo na sekundo in največ eno zahtevo na posamezni povezavi naenkrat. P95 pomeni čas, v katerem se je končalo najmanj 95 % prejetih HTTP odzivov. Neuspešne zahteve zajemajo odzive s statusom, različnim od HTTP 200, in omrežne napake, vključno s časovnimi prekoračitvami. Pri uspešnih HTTP odzivih smo preverili še neprazen seznam s številskim ID-jem in imenom vsake kategorije. Poslani promet je usmerjen na lokalni Quizio. Na odzivni čas vpliva tudi Firebase, ki ga BFF uporablja pri preverjanju prijavljene seje.

| Cilj (zahtev/s) | Dejanska hitrost pošiljanja (zahtev/s) | Poslane zahteve | HTTP 200 | Odprte ob koncu | P95 (ms) | Napake | Kriteriji stopnje |
|---:|---:|---:|---:|---:|---:|---:|---|
| 8 | 8,02 | 968 | 960 | 8 | 546,71 | 0 % | Doseženi |
| 9 | 9,02 | 1.089 | 1.080 | 9 | 633,86 | 0 % | Doseženi |
| 10 | 10,03 | 1.210 | 1.200 | 10 | 556,06 | 0 % | Doseženi |
| 11 | 11,02 | 1.329 | 1.318 | 11 | 646,09 | 0 % | Doseženi |
| 12 | 12,03 | 1.452 | 1.440 | 12 | 657,25 | 0 % | Doseženi |

Vsaka stopnja je bila nastavljena na 120 s. Autocannon je zabeležil dejanska trajanja od 120,62 do 120,71 s. Vseh 5.998 prejetih odzivov je imelo status HTTP 200 in veljavno vsebino. Pri zaustavitvi posamezne stopnje je del zahtev še čakal na odziv. Te zahteve smo v tabeli označili posebej. Tudi če bi vse nedokončane zahteve šteli kot neuspešne, bi delež napak na vsaki stopnji ostal največ 0,83 %.

Vseh pet stopenj je doseglo p95 pod 1.500 ms in delež napak pod 1 %. **`Rmax = 12 zahtev/s`**, kar presega zahtevani prag 10 zahtev/s. **Učinkovitost delovanja je za preizkušeni endpoint v obsegu zmogljivosti ustrezna.** Meritev potrjuje zmogljivost do najvišje preizkušene stopnje pod opisanimi pogoji. [Izpis Autocannona](dokazila/M07-autocannon.txt) · [Rezultati in surovi odzivni časi](dokazila/M07-autocannon.json).

## Ponovitev meritev

Merili smo v ločenem projektu Docker Compose `quizio-naloga8`, s produkcijskim sestavom Next.js 16.2.6 in PostgreSQL 16.15. Za M05 smo uporabili Playwright 1.64.1 in Chromium, za M07 pa Autocannon 8.0.0. [Izpis okolja](dokazila/okolje.txt).

Za ponovitev iz korena repozitorija izvedemo spodnje ukaze. Potrebujemo odvisnosti Playwrighta in Autocannona iz obstoječih nalog ter pripravljena testna računa iz `testing/functional_testing/omar/.env`. M05 in M07 zaženemo zaporedno.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ZK_NALOGE/ZK_naloga8/omar/meritev-m01.ps1
docker compose -p quizio-naloga8 up -d --wait
node ZK_NALOGE/ZK_naloga8/omar/pripravi-lokalne-uporabnike.mjs
node testing/functional_testing/node_modules/@playwright/test/cli.js test -c ZK_NALOGE/ZK_naloga8/omar/playwright.config.ts M05.spec.ts
node testing/functional_testing/node_modules/@playwright/test/cli.js test -c ZK_NALOGE/ZK_naloga8/omar/playwright.config.ts M07.spec.ts
```

## Odstopanja od načrta

Pri prvem zagonu M05 in M07 se brskalnik po oddaji prijavnega obrazca ni premaknil na seznam kvizov v času, ki ga je dopuščal obstoječi test. Napako smo odpravili v pripravi testa: pred vnosom smo počakali na nalaganje prijavne strani in podaljšali čas, dovoljen za prijavo. Ta priprava je izven časovnih meritev. Prvi zagon se je ustavil pred zbiranjem vzorcev. Za ocenjevanje smo ohranili izvirne meje in načrtovane velikosti vzorcev. [Prvi zagon M05](dokazila/M05-prvi-zagon.txt) · [Prvi zagon M07](dokazila/M07-prvi-zagon.txt).

## Sklep

Quizio je v presojenem obsegu dosegel kriterije vseh treh izbranih karakteristik. Pri funkcionalni ustreznosti je presoja zajela sledljivost osnovnih sklopov. Pri zanesljivosti smo preverili vrnitev v poskus po zaprtju zavihka, pri učinkovitosti delovanja pa trajno obremenitev ene bralne poti. Rezultati veljajo za navedeno različico aplikacije, testne podatke in lokalno okolje.
