# Quizio – Ponovitev produktnih meritev

**Avtor** Omar Ždralović

[Poročilo](POROCILO.md) · [Potek in kontrola](POTEK.md) · [Razlaga za zagovor](RAZLAGA_ZA_ZAGOVOR.md)

## Zahteve

- Git, Node.js 24.18.0 in Go 1.27.0 so uporabljene različice izvajalnega okolja. Za primerljivo ponovitev uporabi enake različice.
- ESLint 9.39.4, `@typescript-eslint/parser` 8.59.3 in TypeScript 5.9.3 so iz `next/package-lock.json`. Če `next/node_modules` še ne obstaja, iz korena izvedi `npm ci --prefix next`. V Windows PowerShellu lahko uporabiš `npm.cmd ci --prefix next`.
- Go pri prvem zagonu prenese gocyclo 0.6.0 in morebitne manjkajoče pakete produkcijskega Go modula za razreševanje tipov. Kontrolne vsote gocyclo so v [ločenem modulu](skripte/go/go.sum). Uporabniški računi, baza, aplikacijski strežnik in žetoni niso potrebni.

## Ukazi iz korena repozitorija

```sh
git rev-parse HEAD
node ZK_NALOGE/ZK_naloga8/omar/produktne-metrike/skripte/izmeri.mjs
node ZK_NALOGE/ZK_naloga8/omar/produktne-metrike/skripte/obdelaj.mjs
```

Za enak projektni posnetek uporabi `1180c34fdd3bd6d5014b8aa36c509af2f0b70376`. Če imaš drug HEAD, odpri ločen Git checkout tega commita in vanj skopiraj mapo `produktne-metrike` pod enako relativno pot. Skripta preveri, da se merjeni viri in datoteke dokaznih sledi ujemajo s tamkajšnjim HEAD. Dejansko različico in orodja zapiše v [okolje.json](rezultati/surovi_rezultati/okolje.json).

Meritev zajema sledeni produkcijski Go iz `backend/cmd/server` in `backend/internal` ter TS/TSX iz `next/src`. Generirana koda, namenski mutaciji, testi, infrastruktura, SQL in konfiguracija zunaj analiziranih virov so izločeni. Meritev M01 prebere še izbrane datoteke testnih primerov. [Natančen seznam datotek](rezultati/surovi_rezultati/obseg.json) · [Konfiguracija M01](skripte/sledi-m01.json)

## Samo ponovna razvrstitev

V [meje.json](skripte/meje.json) uredi kriterije za `go` ali `ts` in za metriko `CC`, `SLOC_funkcija`, `SLOC_datoteka`, `WMC`, `CBO` ali `RFC`. Meje `do` so vključujoče in se podajo v naraščajočem vrstnem redu. Zadnja meja `null` pomeni odprt zgornji interval. Vsak interval dobi raven `nizko`, `srednje`, `visoko` ali `zelo visoko`. Kjer kriterij manjka, je v CSV zapisano »ni mogoče zanesljivo razvrstiti«. Drug JSON lahko podaš kot prvi argument skripte `obdelaj.mjs`.

Za nov izračun ravni in grafov izvedi samo drugi ukaz za Node. Že shranjene surove meritve se pri tem ne spremenijo.

## Rezultati

- [Projektni obseg](rezultati/obseg_projekta.csv), [datoteke](rezultati/metrike_datotek.csv), [funkcije in metode](rezultati/metrike_metod.csv), [razredi in tipi](rezultati/metrike_razredov.csv), [opisna statistika in ravni tveganja](rezultati/povzetek.csv).
- [Matrika M01](rezultati/sledljivost_m01.csv) in [dokazne lokacije](rezultati/surovi_rezultati/m01.json).
- [Surovi zapisi analizatorjev](rezultati/surovi_rezultati/) in [štirje grafi](grafi/).
