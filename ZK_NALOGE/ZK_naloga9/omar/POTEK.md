# Quizio – Potek merjenja produktnih metrik

**Avtor** Omar Ždralović

## Pregled in odločitve

Pred merjenjem sem pregledal strukturo in Gitov seznam datotek celotnega repozitorija, glavni README, arhitekturo in funkcionalne zahteve, sestavo Next.js in Go modula, produkcijske vstopne točke, teste ter strukturo Omarjevih prejšnjih oddaj. V Nalogi 7 sem prebral poročilo in preveril vsebino arhiva. Povezavo z izdelano presojo sem preveril v obstoječem Omarjevem poročilu in skripti M01. Rešitve drugih študentov niso bile podlaga za poročilo ali merilnik. Obstoječi testni primeri drugih avtorjev so v M01 uporabljeni kot sled do že opredeljenih zahtev. [Poročilo Naloge 7](../../../ZK_naloga7/omar/POROCILO.md) · [Prejšnja funkcionalna presoja](../POROCILO.md)

Začetni `git status --short` je bil prazen. `git rev-parse HEAD` je vrnil `1180c34fdd3bd6d5014b8aa36c509af2f0b70376`. V zahtevani mapi je bila pri tem commitu že oddaja o presoji po ISO/IEC 25040. Novo besedilo in vse rezultate sem zato shranil v samostojno podmapo `produktne-metrike` ob njej.

Po imenih in končnicah sem pregledal lokalna gradiva in iskal prosojnice o produktnih metrikah ter javne zadetke s ključnimi besedami predmeta, imenom predavatelja in imeni metrik. Lokalni predstavitveni in projektni dokumenti ter javni opis predmeta niso dali potrjenih mej. Lestvico CC sem zato začasno utemeljil z Renesas ter jo primerjal z nastavitvama gocyclo in ESLint. Pragov za SLOC in CK nisem prenesel iz metodološko različnih meritev. [Javna predstavitev predmeta UM FERI](https://ii.feri.um.si/sl/studij/dodiplomski-studij-itk/vrste-potek-studija-itk/) · [Pragovi v poročilu](POROCILO.md#11-meje-in-tveganje)

## Orodja in izvedeni ukazi

- Pregled repozitorija: `git status --short`, `git rev-parse HEAD`, `git ls-tree -d HEAD:ZK_NALOGE`, `git ls-files`, `rg -n` in `tar -tf` za seznam v Omarjevem arhivu Naloge 7.
- Orodja: `node -v`, `go version`, pregled nameščenih paketov in izvornega pravila ESLint `complexity`. `go install github.com/fzipp/gocyclo/cmd/gocyclo@v0.6.0` je v začasni imenik dodal samostojni gocyclo. Prvi prenos je bil blokiran na ravni omrežja, ponovitev z odobrenim dostopom je uspela. Produkcijskih paketov zaradi merjenja nisem dodajal.
- Ločeni Go modul: `go -C ZK_NALOGE/ZK_naloga8/omar/produktne-metrike/skripte/go mod tidy`, `gofmt -w` in `go vet ./...`. Znotraj merilnika Go se v mapi `backend` za razreševanje tipov izvede `go list -mod=readonly -export -deps -json ./cmd/server ./internal/...`.
- Zajem in obdelava: iz korena sem izvedel oba ukaza iz [README](README.md#ukazi-iz-korena-repozitorija). Prvo preverjanje sledi M01 je zajelo preozek niz v trditvi Playwright. Ročno sem preveril dejanski klic `expect(row).toContainText`, popravil iskalni niz in ponovno izvedel zajem. Merilnik CBO prevede tip konstruktorja pri `super()` v pripadajoči objektni tip, da sta `super()` in podedovani član `name` oba vezana na en `Error`.
- Neodvisni primer CC: samostojni gocyclo 0.6.0 sem zagnal nad `backend/internal/httpapi/questions/update_question.go` in `backend/internal/httpapi/attempts/update_attempt_status.go`. Obe meritvi sta vrnili 21 in enaki začetni vrstici kot CSV.
- Obdelovalna skripta preveri prisotnost vseh datotek, veljavnost in obseg vrstic, zvezo med WMC in pripadajočim CC, enoličnost množic CBO/RFC ter vsoto razredov tveganja. Pri pregledu sem ponovno izvedel zajem in obdelavo, preveril relativne povezave in pregledal `git diff --check` ter `git status --short`.

Dodatno preverjanje z običajnim pravilom ESLint pri privzetem pragu 20 je za `POST` na vrstici 57 vrnilo CC 27. Ponovni zajem in obdelava sta ustvarila vseh 16 podatkovnih datotek in grafov z enakimi kontrolnimi vsotami SHA-256. S spremembo zgornje meje srednjega tveganja z 20 na 21 sem preveril, da CC 21 preide iz visokega v srednje tveganje brez spremembe surovega Go JSON. Nato sem ponovno uporabil privzeto konfiguracijo in potrdil enake kontrolne vsote. Preveril sem 62 relativnih povezav, vseh 25 najdenih sledi v izvornih datotekah in veljavnost štirih SVG kot XML.

Končni zajem je vrnil 62 Go in 88 TS/TSX datotek, 791 funkcij in metod, šest Go tipov, en razred TS in 8/8 sklopov M01. Določene različice orodij in commit so v surovem izvozu. [Okolje](rezultati/surovi_rezultati/okolje.json) · [Statistika](rezultati/povzetek.csv)

## Kontrola zahtev

| Zahteva | Status | Dokaz oziroma lokacija v poročilu |
|---|---|---|
| Pregled repozitorija, Omarjevega modela in izvorne različice | IZPOLNJENO | Prvo poglavje tega dokumenta, razdelka 2 in 10 poročila ter `okolje.json`. |
| Karakteristika dejansko temelji na Nalogi 7 | IZPOLNJENO | Razdelek 3, funkcionalna ustreznost in funkcionalna popolnost. |
| Cilj GQM ima vse štiri sestavine in enotni stavek | IZPOLNJENO | Razdelek 4. |
| Najmanj tri merljiva vprašanja in diagram | IZPOLNJENO | Razdelek 5, pet vprašanj in diagram Mermaid. |
| Ustreznost, merljivost, enota in omejitve metrik | IZPOLNJENO | Razdelka 6 in 9. |
| Primerjava dejanskih metrik Naloge 7 in GQM | IZPOLNJENO | Razdelek 7. |
| Utemeljena izbira, navedene različice in ukazi orodij | IZPOLNJENO | Razdelka 8–10 in ukazi v tem dokumentu. |
| Vsaj ena metrika obsega in CC na dejanski kodi | IZPOLNJENO | LOC, SLOC in CC v razdelkih 9–13 in CSV. |
| Najmanj tri CK-metrike oziroma utemeljena prilagoditev | DELNO IZPOLNJENO | WMC, operativni CBO in neposredni RFC v dokumentirani različici na edinem razredu TS, prilagoditve za šest Go tipov. Formalna sprejemljivost Go pristopa zahteva potrditev izvajalca. |
| Natančen opis implementacije in primeri izračuna | IZPOLNJENO | Razdelek 9 in razlaga za zagovor. |
| Kriteriji s preverljivimi viri in razvrstitev, kjer je utemeljena | IZPOLNJENO | Razdelek 11 in `meje.json`. CC je začasen, pri SLOC in CK je razlog naveden. |
| Mejne vrednosti s predavanj | NI IZPOLNJENO | Potrjenih prosojnic ni bilo med dostopnimi viri, potrebna je uskladitev. |
| Meritve na več ravneh, rezultati, statistika, tveganja in štirje grafi | IZPOLNJENO | Razdelka 12–13, surovi JSON, CSV in SVG. |
| Odgovori GQM iz meritev, pregled kode in predlogi | IZPOLNJENO | Razdelki 13–17. |
| Ponovljiva analiza in ločena ponovna razvrstitev | IZPOLNJENO | `README.md`, `skripte/` in `surovi_rezultati/`. |
| Podatki iz izvajanja, povezave in omejitve | IZPOLNJENO | Surovi zapisi, kontrola obdelave, razdelka 16 in 18. |
| Petminutni govor, primeri in najmanj 20 odgovorov za zagovor | IZPOLNJENO | `RAZLAGA_ZA_ZAGOVOR.md`. |
| Pregled Git in ločitev od produkcije ter stare oddaje | IZPOLNJENO | Zabeleženo izhodišče in nov imenik v statusu repozitorija. |
