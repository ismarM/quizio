# Quizio – Programske produktne metrike (Naloga 8)

**Avtor** Omar Ždralović  
**Datum** 14. december 2026  
**Merjena različica** `1180c34fdd3bd6d5014b8aa36c509af2f0b70376`

## 1. Uvod

S statičnim pregledom sem preveril sledljivost osmih osnovnih funkcionalnih sklopov Quizia. Z metrikami obsega, kompleksnosti, povezanosti in odziva sem določil, katerim delom kode je pri tem pregledu smiselno nameniti več pozornosti. Pregled je našel sledi za **8 od 8 sklopov**. Merjenje je zajelo **150 datotek, 791 funkcij in metod ter 13.794 vrstic kode (SLOC)**.

## 2. Analizirani projekt

Quizio je spletna aplikacija za sestavljanje, objavo in reševanje kvizov. Next.js 16.2.6 z Reactom 19 in TypeScriptom obsega uporabniški vmesnik in zaledje za uporabniški vmesnik (BFF). Go 1.26.3 je zahtevana različica modula REST API-ja, ki uporablja Chi in sqlc. PostgreSQL hrani stanje poskusov in prek obvestil poganja osveževanje lestvice s SSE. Firebase Auth, Gemini in Supabase so zunanje storitve za prijavo, generiranje vprašanj in shranjevanje slik. [Arhitektura](../../../../docs/ARCHITECTURE.md) · [Funkcionalne zahteve](../../../../docs/features.md)

## 3. Karakteristika kakovosti

Iz modela Naloge 7 sem izbral **funkcionalno ustreznost**, v okviru katere je izbrana **funkcionalna popolnost**. Aplikacija je za uporabnika uporabna, če zagotavlja celoten potek od prijave do oddaje rešitve in prikaza rezultata. Prisotnost kode in testnih primerov je zato mogoče oceniti s statičnim pregledom sledljivosti. LOC, SLOC, CC in CK pomagajo načrtovati globino tega pregleda. Njihova velikost ne daje ocene funkcionalne popolnosti. Model vsebuje še obnovljivost in zmogljivost, katerih meril v tej analizi ni mogoče nadomestiti s štetjem kode. Vzdrževalnost v Omarjevem modelu ni bila izbrana. Analizabilnost in modularnost sta pri razlagi kodnih kazalnikov pomemben kontekst iz ISO/IEC 25010:2023, pri čemer ostaja predmet ocenjevanja funkcionalna popolnost iz Naloge 7. [Naloga 7](../../../ZK_naloga7/omar/POROCILO.md) · [ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html)

## 4. Cilj GQM

| Element | Opredelitev |
|---|---|
| Namen | Oceniti sledljivost implementacije in usmeriti pregled ter načrtovanje testov. |
| Težava | Ali za osem sklopov najdemo ustrezne sledi in kje zaradi obsega, razvejanosti ali odvisnosti potrebujemo natančnejši pregled? |
| Predmet | Zahteve in sledi testnih primerov za osem sklopov ter produkcijske datoteke Go in TypeScript/TSX, opisane v obsegu. |
| Zorni kot | Razvijalec Quizia, ki pregleduje kodo in pripravlja funkcionalne teste. |

**Enoten cilj.** Z vidika razvijalca Quizia statično preučiti implementacijo in testne sledi osmih osnovnih sklopov ter izvorno kodo Go in TypeScript/TSX, da ocenimo sledljivost funkcionalne popolnosti in prepoznamo obsežne, razvejane ali močno povezane enote za podrobnejši pregled. [Basili, Caldiera in Rombach, GQM](https://www.cs.umd.edu/~basili/publications/technical/T89.pdf)

## 5. Vprašanja in sledljivost

| Cilj | Vprašanje | Metrike |
|---|---|---|
| G | V1. Za koliko od osmih osnovnih sklopov sta preverljivi implementacija in sled do testnega primera? | M01 |
| G | V2. Koliko kode obsegata obe plasti in v katerih datotekah oziroma funkcijah je največ kode za pregled? | P1 LOC, P2 SLOC |
| G | V3. Kako je porazdeljena kompleksnost funkcij in metod ter pri katerih razredih ali tipih se kompleksnost metod sešteva v največjo vrednost? | P3 CC, P4 WMC |
| G | V4. Koliko različnih zunanjih tipov je povezanih z analiziranimi razredi ali tipi? | P5 CBO |
| G | V5. Kako široka je množica lastnih metod in statično razrešenih neposrednih klicev? | P6 RFC |

```mermaid
flowchart TD
    G["G: sledljivost funkcionalne popolnosti in prednostni pregled"]
    G --> V1["V1: sledljivost zahtev"]
    G --> V2["V2: obseg kode"]
    G --> V3["V3: kompleksnost"]
    G --> V4["V4: povezanost"]
    G --> V5["V5: množica odziva"]
    V1 --> M01["M01"]
    V2 --> LOC["P1 LOC"]
    V2 --> SLOC["P2 SLOC"]
    V3 --> CC["P3 CC"]
    V3 --> WMC["P4 WMC"]
    V4 --> CBO["P5 CBO"]
    V5 --> RFC["P6 RFC"]
```

## 6. Ustreznost in merljivost metrik

| ID in polno ime | Podkarakteristika in vloga | Merska enota in raven | Zakaj odgovarja in kako je bila izmerjena | Omejitev |
|---|---|---|---|---|
| M01 – pokritost osmih osnovnih sklopov | Funkcionalna popolnost, kazalnik z dokazi o sledljivosti | % sklopov, predhodno določenih osem | V1 neposredno prešteje pare dokazov. Sledi so bile poiskane po znanih mestih in pregledane v kodi. | Obstoj sledi ne potrdi uspešne izvedbe ali izpolnitve vsake posamezne zahteve. |
| P1 – Lines of Code | Posredno za načrt pregleda funkcionalne popolnosti, strukturni vidik analizabilnosti | fizične vrstice, datoteka in obseg | V2 pokaže obseg gradiva. Skripta prešteje fizične vrstice. | Na izid vplivajo komentarji, prazne vrstice in oblikovanje. |
| P2 – Source Lines of Code | Posredno, analizabilnost gradiva za pregled | vrstice z žetonom, datoteka, funkcija, metoda in obseg | V2 izmeri vrstice izvorne kode. Razčlenjevalnika Go in TS dasta položaje žetonov. | Obseg je odvisen od oblikovanja. Funkcijske vrstice se lahko prekrivajo. |
| P3 – Cyclomatic Complexity | Posredno, analizabilnost in načrt testiranja | enote CC, funkcija ali metoda | V3 primerja razvejanost. gocyclo in ESLint vrneta vrednost iz sintakse. | Jezikovni konstrukti in pravilo za gnezdenje vplivajo na vrednost. |
| P4 – Weighted Methods per Class | Posredno, analizabilnost in načrt testiranja | vsota CC, razred ali Go tip s sprejemnikom | V3 pokaže skupno razvejanost pripadajočih metod. Lastna skripta sešteje izmerjeni CC. | Rezultat raste tudi s številom metod. Go izvedba je prilagoditev. |
| P5 – Coupling Between Object Classes | Posredno, modularnost | različne imenovane entitete, razred ali Go tip s sprejemnikom | V4 pokaže velikost neposredne povezanosti. Preverjevalnika tipov razrešita deklaracije. | Go šteje strukturne tipe, TS uporabo članov. Skupni prag bi mešal različni definiciji. |
| P6 – Response for a Class | Posredno, analizabilnost in testiranje integracij | različni statični cilji, razred ali Go tip s sprejemnikom | V5 prešteje unijo lastnih metod in razrešenih neposrednih klicev. | Del dinamičnih ciljev in gnezdenih funkcij ostane zunaj množice. |

## 7. Primerjava z modelom Naloge 7

| Metrika | Podkarakteristika kakovosti | Prisotna v Nalogi 7 | Prisotna v GQM | Odločitev | Utemeljitev |
|---|---|---|---|---|---|
| M01 | Funkcionalna popolnost | Da | Da | OHRANJENA | Enak obseg osmih sklopov, formula 100 × I / 8 in kriteriji. Tokrat sledi zapišemo po datoteki in vrstici. |
| M05 | Obnovljivost | Da | Ne | IZLOČENA | Delež obnovitev z ohranjenimi odgovori v največ 10 s zahteva delujoč sistem in Playwright. Iz modela je ohranjen kriterij ≥90 % za ustrezno, 80–<90 % za delno in <80 % za neustrezno. |
| M07 | Zmogljivost | Da | Ne | IZLOČENA | Najvišja veljavna trajna obremenitev `Rmax` je rezultat merjenja z Autocannonom. Kriteriji ostajajo ≥10, 8–<10 in <8 zahtev/s ob pogojih p95 <1500 ms, <1 % napak in veljavnih odzivih. |
| LOC | Funkcionalna popolnost, posredno prek analizabilnosti | Ne | Da | DODANA | Pokaže količino gradiva, ki ga je treba pregledati. |
| SLOC | Funkcionalna popolnost, posredno prek analizabilnosti | Ne | Da | DODANA | Prikaže količino vrstic s kodo brez samostojnih komentarjev. |
| CC | Funkcionalna popolnost, posredno prek analizabilnosti in testiranja | Ne | Da | DODANA | Usmeri pregled zahtevnejših poti. |
| WMC | Funkcionalna popolnost, posredno prek analizabilnosti | Ne | Da | DODANA | Primerja seštevek kompleksnosti metod posameznih enot. |
| CBO | Funkcionalna popolnost, posredno prek modularnosti | Ne | Da | DODANA | Pokaže, čez katere tipe se lahko razširi pregled spremembe. |
| RFC | Funkcionalna popolnost, posredno prek analizabilnosti in testiranja | Ne | Da | DODANA | Pomaga poiskati enote z več potencialnimi sodelovanji. |

Izločitev velja za ta GQM. M05 in M07 ostajata veljavna elementa celotnega modela. Nobena formula Naloge 7 ni bila spremenjena. [Specifikacija modela](../../../ZK_naloga7/omar/POROCILO.md)

## 8. Izbira merilnih orodij

| Kandidat | Jeziki in podpora | Izvoz, dostop in odločitev |
|---|---|---|
| tsmetrics 0.4.0 | TS/TSX, LOC/SLOC, CC, WMC, strukturni CBO in RFC po imenih klicev. | Brezplačen MIT, različica je določljiva, podpira JSON/CSV/HTML. Primeren za TS, raziskavo pa bi še vedno dopolnili z Go. Za edini razred TS sem uporabil že nameščena ESLint in TypeScript z razreševanjem simbolov. [Dokumentacija](https://gabrielrf97.github.io/tsmetrics/) |
| Lizard | Go, JavaScript in TypeScript. NLOC in CC ter druge funkcijske mere. | Odprtokoden, CLI, knjižnica in CSV. Objavljena dokumentacija ne pokriva celotne trojice WMC/CBO/RFC ali jamstva enakovredne obravnave TSX pri tej meritvi. [Dokumentacija](https://github.com/terryyin/lizard) |
| ESLint 9.39.4 | Razčlenjevalnik 8.59.3 podpira TS/TSX. Klasično pravilo `complexity` vrne CC vsake funkcije. | Odprtokoden in že nameščen. Programski vmesnik omogoča strukturiran izvoz. CK izračuna dopolnilna skripta. [Pravilo in koda uporabljene različice](https://github.com/eslint/eslint/blob/v9.39.4/lib/rules/complexity.js) |
| gocyclo 0.6.0 | Go CC z obiskom AST. | Odprtokoden in brezplačen. CLI izpiše vrednosti in lokacije, knjižnica vrne neposredno število. Vključena je v ločen Go modul. [gocyclo 0.6.0](https://github.com/fzipp/gocyclo/tree/v0.6.0) |
| SonarQube | Go in JS/TS, ncloc in jezikovno specifičen CC. | Dokumentirane metrike dostopne prek API, analizo je mogoče ponoviti z enako različico. Uporaben bi bil za projektne trende, dokumentirani nabor ne potrjuje zahtevane trojice za ta jezika in neposrednega funkcijskega izvoza CC. [Metrike](https://docs.sonarsource.com/sonarqube-server/user-guide/code-metrics/metrics-definition) |
| CK | Odprtokodno orodje s CSV za razrede in metode Java, med drugim WMC, CBO in RFC z lastnimi definicijami. | Brezplačno in ponovljivo za Javo. Quizio nima produkcijskih razredov Java. [CK](https://github.com/mauricioaniche/ck) |
| Understand | Katalog pokriva več jezikov in objektnih definicij. Podpora je navedena za vsako metriko posebej. | Komercialno orodje, API in izvoz sta dokumentirana. Pregled kataloga ni potrdil vseh želenih različic za Go in TS/TSX v istem brezplačnem postopku. [Katalog metrik](https://documentation.scitools.com/metrics/index.html) |

Izbral sem kombinacijo gocyclo, standardnih paketov `go/ast`, `go/scanner`, `go/types`, ESLint in prevajalnika TypeScript 5.9.3. Lastni merilnik izvozi uporabljene definicije in množice v JSON. TS AST je potrdil en razred, `ServerFetchError`. Go uporablja imenovane tipe z metodami in kompozicijo. Enota Go je zato imenovani tip z vsaj eno produkcijsko metodo, sprejemniki `T` in `*T` se združijo, enote pa razlikujemo po poti paketa. Funkcijske komponente React ostanejo funkcije. Tri metrike CK so izračunane na dejanskem razredu TS v dokumentiranih različicah in na Go tipih s prilagojeno definicijo. Za obravnavo Go različic kot izpolnitev zahteve za standardne CK-metrike je potrebna potrditev izvajalca. [Go FAQ](https://go.dev/doc/faq#Is_Go_an_object-oriented_language) · [Chidamber in Kemerer, 1994](https://sites.pitt.edu/~ckemerer/CK%20research%20papers/MetricForOOD_ChidamberKemerer94.pdf)

## 9. Dejanski izračuni

| Metrika | Implementacija in kratek primer |
|---|---|
| M01 | `100 × I / 8`, pri čemer šteje sklop z vsemi izbranimi sledmi, vključno s kodo in testom. Skripta poišče dobesedne odlomke in shrani lokacije, vsebinski pregled pa potrdi njihov pomen. Primer sedmih sklopov pomeni 87,5 %. |
| LOC | Fizične vrstice v izvorni datoteki, vključno s praznimi vrsticami in komentarji. Zaključni prelom vrstice sam ne doda nove vrstice. Datoteka s tremi vrsticami kode, enim samostojnim komentarjem in eno prazno vrstico ima LOC 5. |
| SLOC | Različne neprazne fizične vrstice, ki jih pokriva vsaj en nekomentarski žeton. Go scanner izpusti samodejno vstavljena podpičja in komentarje. TypeScript uporablja tok žetonov parserja ESLint, ki je ločen od komentarjev. Komentar poleg kode vrstice ne odšteje. Večvrstični žeton prispeva vse neprazne vrstice, ki jih pokriva. V funkciji štejemo te vrstice znotraj njenega izvornega intervala. V prejšnjem primeru je SLOC 3. |
| CC – Go | `gocyclo.Complexity` začne pri 1 in doda 1 za vsak `if`, `for`, `range`, neprivzeti `case` v `switch`, neprivzeti primer v `select`, `&&` in `||`. Gnezdene funkcije prispevajo k rezultatu zunanje funkcije, v CSV pa imajo tudi lastno vrstico. `if a && b` ima CC 3. |
| CC – TypeScript/TSX | ESLint v klasičnem načinu začne pri 1. Prišteva `if`, ternarni izraz, `catch`, zanke `for`, `for…in`, `for…of`, `while`, `do…while`, neprivzeti `case`, logične izraze (`&&`, `||`, `??`), privzete vrednosti v vzorcih prirejanja, logično prirejanje in vsako opcijsko lastnost ali klic. Zajem pri pragu 0 zabeleži vse funkcije. Inicializatorja polja ali statičnega bloka kot implicitne poti ne poročamo med funkcijami. Gnezdena funkcija dobi samostojen CC. `return x?.name ?? "-"` ima CC 3. |
| WMC | Vsota dejanskega CC deklariranih metod s telesom. Pri TS šteje deklarirani konstruktor, pri Go pa vse izmerjene metode z enakim poimenovanim sprejemnikom. Funkcija `New` zunaj tipa ostane samostojna, promovirane ali podedovane metode niso dodane. Dve metodi s CC 2 in 3 dasta WMC 5. |
| CBO – Go | Po razrešitvi tipov število različnih zunanjih imenovanih tipov v zapisu strukture oziroma osnovnega tipa in podpisih metod (parametri in rezultati), vključno s kompozicijo in imenovanimi tipi iz knjižnic. Vzdevke razreši do dejanskih tipov, lastni in preddefinirani tipi se izločijo. Uporaba samo v telesu metode ne prispeva. Če ima tip dve polji `*Store` in parameter `Context`, je CBO 2. |
| CBO – TypeScript | Operativna različica CK na razredu. Prešteje različne razrešene lastnike članov (razred ali vmesnik), do katerih telo članov dostopa z lastnostjo ali indeksom. Vključi razrešeni bazni tip pri `super` in tip pri `new`. Lastni tip se izloči, sami podpisi ne prispevajo, gnezdene funkcije se preskočijo. Dva dostopa do člana istega zunanjega razreda pomenita CBO 1. |
| RFC | Kardinalnost unije lastnih metod in neposredno razrešenih funkcij, metod oziroma konstruktorjev, klicanih v njihovih telesih. Go uporabi identiteto paketa in sprejemnika, pri stabilnem neizvoženem paketnem vzdevku tudi znani začetni cilj, TS pa razrešeni podpis in njegovo deklaracijo. Vgrajene funkcije in pretvorbe Go se izločijo. Metode v gnezdenih anonimnih funkcijah ter tranzitivne in nerazrešene poti so zunaj unije. Dve lastni metodi, interni klic med njima in dva klica iste zunanje funkcije dajo RFC 3. |

Go RFC spremlja tudi število nerazrešenih klicnih mest. Ta števec se ne prišteje RFC. TS RFC uporablja deklaracijo podpisa, zato lahko preobremenjeni podpisi predstavljajo različne statične cilje. LCOM, DIT in NOC niso del meritev. [Izvorna koda gocyclo](https://github.com/fzipp/gocyclo/blob/v0.6.0/complexity.go) · [Go scanner](https://pkg.go.dev/go/scanner) · [Go types](https://pkg.go.dev/go/types) · [ESLint complexity](https://eslint.org/docs/latest/rules/complexity.html) · [TypeScript Compiler API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API)

## 10. Obseg in postopek

V analizo so šle vse sledene datoteke `.go` v `backend/cmd/server` in `backend/internal` ter vse sledene datoteke `.ts` in `.tsx` v `next/src` po izločitvah. Tako so zajeti API, strežniška konfiguracijska logika, vmesnik in BFF, vključno s sledeno in vzdrževano kodo shadcn v `next/src/components/ui`. Izločeni so generirani sqlc in Swagger, namenski mutaciji `*-faulty.go`, testne in deklaracijske datoteke, pomožni ukaz `cmd/generate_cert`, `backend/private/tests` ter testna koda zunaj produkcijskih map. CSS, slike, SQL in migracije, projektne konfiguracije, dokumentacija, prejšnje oddaje in neizvorno gradivo so zunaj obsega produktnih metrik. Gitov seznam izključi nesledene `.git`, `node_modules`, `.next`, `build`, `dist` in lokalne skrivnosti. Zunanje knjižnice in generirani tipi so lahko referenčni cilji pri razreševanju, vendar nimajo izmerjenih vrstic ali lastnih vrstic rezultatov. Pri M01 so izbrane testne datoteke uporabljene kot dokazne sledi. [Popis datotek in izločitev](rezultati/surovi_rezultati/obseg.json)

Najprej sem preveril čisto stanje analiziranih virov in odčital HEAD. Iz merilnika Go sem pridobil AST, žetone in tipe, za TS/TSX sem izvedel ESLint in sestavil program za razreševanje simbolov. Rezultate sem shranil v JSON, nato jih razvrstil in izvozil v CSV ter SVG. Datoteke brez funkcij prispevajo k datotečnim in projektnim SLOC. Funkcijskih obsegov zaradi gnezdenja ne seštevam za projektni SLOC. [Ponovitev](README.md) · [Surovi rezultati](rezultati/surovi_rezultati/) · [Potek](POTEK.md)

## 11. Meje in tveganje

V lokalnih datotekah in javno dostopnih zadetkih za predmet nisem našel prosojnic z mejnimi vrednostmi. Uporabil sem **začasno** štiristopenjsko lestvico iz priročnika Renesas Synergy, katerega kontekst je vgrajena programska oprema v C. Podlaga je sorodna mera CC na ravni funkcije. Uporabljeni jezikovni izvedbi se razlikujeta pri opcijskih klicih, logičnih izrazih in gnezdenju, zato lestvica usmerja pregled. Za Go je območje 10–20 skladno z razponom priporočila za nastavitev gocyclo. ESLint pri privzetem pragu 20 opozori pri vrednosti nad 20, v našem merjenju to prizadene eno TS funkcijo. Pred oddajo je treba lestvico uskladiti z dostopnim gradivom predmeta. [Renesas, str. 27](https://www.renesas.com/en/document/mat/synergy-software-quality-handbook#page=33) · [Golangci-lint, gocyclo](https://golangci-lint.run/docs/linters/configuration/#gocyclo) · [ESLint, privzeti prag](https://eslint.org/docs/latest/rules/complexity.html)

| Metrika | Jezik | Nizko | Srednje | Visoko | Zelo visoko | Vir ali razlog |
|---|---|---:|---:|---:|---:|---|
| CC funkcije ali metode | Go | 1–10 | 11–20 | 21–50 | ≥51 | Začasna lestvica Renesas, preverjeno priporočilo gocyclo. |
| CC funkcije ali metode | TS/TSX | 1–10 | 11–20 | 21–50 | ≥51 | Začasna lestvica Renesas, preverjena ločnica pri privzetem ESLint 20. |
| SLOC funkcije in datoteke | Go, TS/TSX | — | — | — | — | Ni mogoče zanesljivo razvrstiti. Primerljive meje za štetje vrstic z žetoni niso potrjene. |
| LOC datoteke | Go, TS/TSX | — | — | — | — | Opisna mera za velikost datoteke, brez razvrstitve. |
| WMC, CBO, RFC | Go, TS | — | — | — | — | Ni mogoče zanesljivo razvrstiti. Različne izvedbe, en dejanski razred TS in majhen nabor Go tipov. |
| M01 | projekt | — | — | — | — | Kriteriji iz Naloge 7: 100 % ustrezno, 87,5–<100 % delno, <87,5 % neustrezno. |

Raziskave o pragovih potrjujejo pomen izbire populacije in operacionalizacije. Odstotkov verjetnosti napak iz zunanjega priročnika na Quizio ne prenašam. Konfiguracija v [meje.json](skripte/meje.json) omogoča spremembo mej po jeziku in metriki iz shranjenega JSON. [Raziskava pragov produktnih metrik](https://www.mdpi.com/2076-3417/11/23/11377)

## 12. Rezultati

| Plast | Datoteke | Funkcije in metode | Razredi | Go tipi s sprejemnikom | LOC | SLOC |
|---|---:|---:|---:|---:|---:|---:|
| Go | 62 | 110 | 0 | 6 | 4.176 | 3.227 |
| TypeScript/TSX | 88 | 681 | 1 | — | 11.968 | 10.567 |
| Skupaj | 150 | 791 | 1 | 6 | 16.144 | 13.794 |

| Populacija in metrika | Povprečje | Mediana | Najmanj | Največ |
|---|---:|---:|---:|---:|
| Vse datoteke, LOC | 107,63 | 59,5 | 6 | 1.015 |
| Vse datoteke, SLOC | 91,96 | 51,5 | 4 | 907 |
| Go datoteke, SLOC | 52,05 | 44,5 | 8 | 207 |
| TS/TSX datoteke, SLOC | 120,08 | 62,5 | 4 | 907 |
| Go funkcije, SLOC | 23,75 | 13 | 3 | 123 |
| TS/TSX funkcije, SLOC | 18,08 | 6 | 1 | 806 |
| Go funkcije, CC | 4,95 | 3 | 1 | 21 |
| TS/TSX funkcije, CC | 2,21 | 1 | 1 | 27 |
| Go tipi, WMC | 58,33 | 52,5 | 2 | 123 |
| Go tipi, CBO | 5,83 | 6 | 0 | 10 |
| Go tipi, RFC | 38,00 | 34 | 8 | 86 |
| Edini razred TS, WMC / CBO / RFC | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 | 1 / 1 / 2 |

| Populacija CC | Nizko | Srednje | Visoko | Zelo visoko | Nerazvrščeno |
|---|---:|---:|---:|---:|---:|
| Go (110) | 91 (82,73 %) | 17 (15,45 %) | 2 (1,82 %) | 0 (0 %) | 0 (0 %) |
| TS/TSX (681) | 665 (97,65 %) | 15 (2,20 %) | 1 (0,15 %) | 0 (0 %) | 0 (0 %) |

Za SLOC je nerazvrščenih 150/150 datotek in 791/791 funkcij in metod. Za vsako CK-metriko je nerazvrščenih 6/6 tipov Go in 1/1 razred TS. V vsakem navedenem primeru gre za 100 % populacije. [Datoteke](rezultati/metrike_datotek.csv) · [Funkcije in metode](rezultati/metrike_metod.csv) · [Razredi in tipi](rezultati/metrike_razredov.csv) · [Povzetek s številom in deleži](rezultati/povzetek.csv)

![Porazdelitev CC po jezikih](grafi/porazdelitev-cc.svg)

![Odstotki po ravneh tveganja za CC](grafi/tveganje.svg)

![Največji CC po jezikih](grafi/najkompleksnejse.svg)

![Primerjava vrednosti CK](grafi/ck.svg)

## 13. Analiza najbolj izpostavljenih enot

| Datoteka in enota | SLOC | CC | Začasno tveganje SLOC / CC | Kaj prispeva k vrednosti |
|---|---:|---:|---|---|
| [`UpdateAttemptStatus`](../../../../backend/internal/httpapi/attempts/update_attempt_status.go#L26) | 93 | 21 | nerazvrščeno / visoko | Avtentikacija, status poskusa, iztek časa, zanki za preverjanje odgovorov in napake pri shranjevanju. |
| [`UpdateQuestion`](../../../../backend/internal/httpapi/questions/update_question.go#L27) | 114 | 21 | nerazvrščeno / visoko | Preverjanje pravic in stanja kviza, aktivna transakcija ter dve različni poti za branje ali zamenjavo odgovorov. |
| [`POST`, generiranje vprašanj](../../../../next/src/app/api/ai/generate-questions/route.ts#L57) | 116 | 27 | nerazvrščeno / visoko | Združuje preverjanje uporabnika, konfiguracije in zahtevka, klic Gemini ter več poti obravnave odgovora. K vrednosti prispevajo tudi privzeti parameter, logični operatorji in opcijsko veriženje. |
| [`AdminQuizEditor`](../../../../next/src/components/admin/AdminQuizEditor.tsx#L53) | 678 | 18 | nerazvrščeno / srednje | Urejanje in prikaz velikega obrazca. ESLint izmeri gnezdene dogodkovne funkcije posebej. |
| [`AdminQuizForm`](../../../../next/src/components/admin/AdminQuizForm.tsx#L61) | 806 | 13 | nerazvrščeno / srednje | Največ SLOC pri posamezni funkciji, veliko JSX ter več funkcij za dogodke. |

| Razred ali tip | WMC | CBO | RFC | Tveganje WMC / CBO / RFC |
|---|---:|---:|---:|---|
| [`quizzes.Handler`](../../../../backend/internal/httpapi/quizzes/handler.go#L12) | 123 | 10 | 86 | nerazvrščeno / nerazvrščeno / nerazvrščeno |
| [`attempts.Handler`](../../../../backend/internal/httpapi/attempts/handler.go#L11) | 93 | 9 | 42 | nerazvrščeno / nerazvrščeno / nerazvrščeno |
| [`ServerFetchError`](../../../../next/src/lib/api/server-fetch.ts#L15) | 1 | 1 | 2 | nerazvrščeno / nerazvrščeno / nerazvrščeno |

## 14. Odgovori na GQM

**V1 – sledljivost.** Najdenih je bilo 25 od 25 načrtovanih sledi. Vseh osem sklopov se je uvrstilo v števec M01, zato sta rezultat in edina vrednost M01 **100 %**. Za shranjevanje odgovora sta sledi klic `UpsertAttemptQuestion` in preverjanje odgovora po osvežitvi v Nalogi 6. Za lestvico sta sledi `StreamLeaderboard` in scenarij OMR-FT-03, ki preveri prikaz rezultata prek SSE. Ocena po lastnem kriteriju Naloge 7 je **ustrezno** za pregledanih osem sklopov. Sledi testov so dokaz njihove prisotnosti in področja preverjanja. Za močnejšo presojo bi matriko dopolnil s podzahtevami in z rezultati izvajanja. [Sledljivost](rezultati/sledljivost_m01.csv) · [Lokacije dokazov](rezultati/surovi_rezultati/m01.json)

**V2 – obseg.** Od 13.794 SLOC jih je 10.567 (76,61 %) v TS/TSX in 3.227 (23,39 %) v Go. Povprečna datoteka ima 91,96 SLOC, mediana je 51,5, razpon 4–907. Mediana funkcij je 13 SLOC v Go in 6 v TS, čeprav najbolj obsežna funkcija TS, `AdminQuizForm`, doseže 806 SLOC. V Go ima največ SLOC datoteka `shared/types.go` (207), kar je predvsem obseg modelov, najdaljša funkcija pa je `CreateQuiz` (123). Vse te enote so po SLOC nerazvrščene. Pri spremembah obrazca bi najprej pregledal dele za vprašanja in odgovore, ki prispevajo velik del telesa komponente.

**V3 – kompleksnost.** Nizko tveganje ima 82,73 % funkcij Go in 97,65 % funkcij TS/TSX. Srednje 15,45 % oziroma 2,20 %, visoko 1,82 % oziroma 0,15 %, zelo visokih ni. Medianama 3 in 1 ustrezata povprečji 4,95 in 2,21. Izstopajo tri enote s CC najmanj 21 iz zgornje tabele. Prilagojeni WMC tipov Go ima razpon 2–123, mediano 52,5 in povprečje 58,33. `quizzes.Handler` ima 18 metod in WMC 123, kar vključuje poti izdelave in obdelave kvizov ter strežbo lestvice. `ServerFetchError` ima WMC 1 iz konstruktorja brez vej. Delež nerazvrščenih pri WMC je 100 %. Za pregled funkcionalne popolnosti bi prioritetno preveril alternativne poti shranjevanja, urejanja in napak zunanje storitve.

**V4 – povezanost.** CBO šestih tipov Go ima povprečje 5,83, mediano 6 in razpon 0–10. `quizzes.Handler` doseže 10 različnih tipov, med njimi `sql.DB`, `sqlc.Queries`, `LeaderboardHub` in tipa zahteve ter odziva HTTP. `attempts.Handler` jih doseže 9. CBO razreda `ServerFetchError` je 1 zaradi uporabe baznega `Error`. Vse enote so pri CBO nerazvrščene. Največje Go vrednosti kažejo, da pri spremembi funkcionalnosti kvizov potrebujemo pregled slojev API-ja, podatkovnega dostopa in lestvice. Pri podrobnem pregledu bi preveril, katere odvisnosti res potrebuje posamezen sklop, pri čemer tipovne reference v telesu metod Go niso del te metrike.

**V5 – množica odziva.** Go RFC ima povprečje 38, mediano 34 in razpon 8–86. Pri `quizzes.Handler` je 86 razrešenih različnih odzivov ob 11 nerazrešenih klicnih mestih. V množico sodijo lastne metode in klici, kot sta `sqlc.Queries.CreateQuiz` in `LeaderboardHub.Subscribe`. Pri `ServerFetchError` sta člana množice lastni in bazni konstruktor, kar da RFC 2. Vse enote so pri RFC nerazvrščene. Pri kvizih in lestvici bi pri načrtovanju testov posebej preveril meje z bazo in s posodabljanjem po SSE. Za natančnejšo oceno bi pregledal še dejanske cilje nerazrešenih in odloženih klicev. [Množice razrešenih ciljev Go](rezultati/surovi_rezultati/go.json) · [Množice TS](rezultati/surovi_rezultati/typescript.json)

## 15. Predlogi za izboljšanje

1. Pri `UpdateAttemptStatus` bi posebej dokumentiral in preizkusil shranjevanje veljavnega odgovora, zavrnitev odgovora za tuje vprašanje, že končan poskus ter iztek časa. Ločeno preverjanje pravil in zapisovanja bi olajšalo pregled.
2. Pri `UpdateQuestion` bi ločil validacijo vhodov in pravil zaklepanja od dela, ki v transakciji posodobi vprašanje in odgovore. Posebej bi preveril primer, v katerem se seznam odgovorov ohrani.
3. Pri generiranju vprašanj bi ločil pripravo vhodov, komunikacijo z Gemini in validacijo vrnjenega JSON. Dopolnil bi testne scenarije za neveljaven odgovor storitve in za manjkajoč pričakovani rezultat.
4. Pri skrbniškem obrazcu in tipu `quizzes.Handler` bi pred nadaljnjimi spremembami pregledal meje med urejanjem metapodatkov, sestavljanjem vprašanj ter lestvico. Obvezne sledi in testi naj se ohranijo po vsaki večji razdelitvi odgovornosti.

## 16. Omejitve

- Ocena funkcionalne popolnosti velja za osem vnaprej opredeljenih sklopov. Prisotnost sledi je posreden dokaz, uspešna izvedba testov zahteva dinamično preverjanje.
- Go in TS različno obravnavata gnezdene funkcije in jezikovne konstrukte. Števec funkcij vključuje anonimne funkcije, zato so smiselne zlasti primerjave znotraj iste plasti. Razpon funkcije lahko vključuje vrstice notranjih funkcij.
- CK populacija v TS ima en razred. Go nima razredne hierarhije, zato metrik Go ni mogoče neposredno primerjati s populacijami razredov Java ali TS. CBO v TS šteje uporabo članov, v Go pa strukturne tipe. RFC temelji na neposrednih statičnih povezavah.
- Razvrstitev CC je nadomestna. SLOC in CK nimajo potrjenih pragov za izbrane definicije. Visoka vrednost pomeni prednost za pregled in sama ne potrdi napake.

## 17. Zaključek

Po kriteriju M01 iz Naloge 7 je Quizio funkcionalno ustrezen **v obsegu funkcionalne popolnosti osmih pregledanih sklopov**. Razvejanost se po začasnih kriterijih osredotoča predvsem na posodabljanje poskusov, urejanje vprašanj in klic za generiranje vprašanj. Vrednosti WMC, CBO in RFC skupaj kažejo, da je `quizzes.Handler` primeren za poglobljen pregled ob spremembah kvizov in lestvice. Za končno uskladitev oddaje sta odprti potrditev pragov s predavanj in presoja, kako izvajalec obravnava prilagoditve CK za Go. [Kontrolna tabela](POTEK.md#kontrola-zahtev)

## 18. Viri in dokumentacija

- ISO/IEC 25010:2023, model kakovosti programskega izdelka. [ISO](https://www.iso.org/standard/78176.html)
- Basili, Caldiera in Rombach, metoda GQM. [Izvirno poglavje](https://www.cs.umd.edu/~basili/publications/technical/T89.pdf)
- Chidamber in Kemerer, *A Metrics Suite for Object-Oriented Design*, 1994. [Članek](https://sites.pitt.edu/~ckemerer/CK%20research%20papers/MetricForOOD_ChidamberKemerer94.pdf)
- Watson in McCabe, *Structured Testing*, NIST SP 500-235. [NIST](https://www.nist.gov/publications/structured-testing-testing-methodology-using-cyclomatic-complexity-metric)
- Dokumentacija analizatorjev in viri pragov so povezani v poglavjih 8–11. Lokalna spremna gradiva so [Naloga 7](../../../ZK_naloga7/omar/POROCILO.md), [POTEK.md](POTEK.md) in [RAZLAGA_ZA_ZAGOVOR.md](RAZLAGA_ZA_ZAGOVOR.md).
