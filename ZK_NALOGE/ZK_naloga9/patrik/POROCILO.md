# Naloga 9 – Produktne metrike programske kode (Quizio)

## 1. GQM

Karakteristika: **vzdrževalnost** (naloga 7). Predmet: Go zaledje (`backend/internal`, `backend/cmd`), brez generirane kode (`sqlc`, Swagger), `*-faulty.go` in testov.

| Vprašanje | Metrika | Ali odgovarja na vprašanje? | Merljiva? |
|---|---|---|---|
| **V1** Kako obsežna je koda in kje je skoncentrirana? | **NCLOC** | Da, po paketih pokaže, kje je koda. O kakovosti sama ne pove ničesar, zato je kontekst za V2–V4. | Da (SonarQube) |
| **V2** Ali so funkcije dovolj enostavne za razumevanje in testiranje? | **CC** | Da. CC je število osnovnih poti, torej mera razvejanosti in število testov za pokritje osnovnih poti. | Da (SonarQube, po funkcijah `ckgo`) |
| **V3** Ali so razredi primerne velikosti in imajo eno odgovornost? | **WMC**, **LCOM4** | WMC meri velikost razreda, LCOM4 kohezijo. LCOM4 le delno: pri vzorcu Handler je vedno 1, ker vse metode uporabljajo `h.queries`. | Da (`ckgo`) |
| **V4** Ali sprememba v enem razredu ostane lokalna? | **CBO** | Da. Ne šteje pa sklopljenosti s funkcijami paketov (npr. `shared.WriteError`), ker te niso razredi. | Da (`ckgo`) |

V Go je »razred« imenovani tip z metodami. V zaledju jih je 6: štirje `Handler`-ji, `LeaderboardHub` in `Config`.

**Preučene in izločene metrike**

| Metrika | Razlog za izločitev |
|---|---|
| DIT, NOC | Go nima dedovanja, zato sta pri vseh tipih 0. |
| RFC | Klici so večinoma klici funkcij paketov in metod `sqlc.Queries`. RFC bi sledila WMC in CBO, novega odgovora ne bi dala. |
| Kognitivna kompleksnost | Odgovarja na isto vprašanje kot CC. CC ohranimo, ker ima uveljavljene mejne vrednosti. |

## 2. Orodja in izračun metrik

**Metrike CK** so nabor objektnih metrik, ki sta ga predlagala Chidamber in Kemerer [5]: WMC, DIT, NOC, CBO, RFC in LCOM. Merijo velikost, dedovanje, sklopljenost in kohezijo razredov.

SonarQube (Community Build 26.12, Docker) za Go metrik CK ne računa, zato jih izračuna analizator [`ckgo`](ckgo/main.go) (`go/ast`, `go/types`).

| Metrika | Vrsta | Orodje | Izračun |
|---|---|---|---|
| NCLOC | obseg | SonarQube | vrstice z vsaj enim znakom, ki ni presledek ali komentar |
| CC | kompleksnost | SonarQube, `ckgo` | `1 + if + for + case (brez default) + && + \|\|`; veje `case` v `select` se ne štejejo |
| WMC | CK | `ckgo` | vsota CC vseh metod tipa |
| CBO | CK | `ckgo` | število projektnih tipov, s katerimi je tip sklopljen v obe smeri (uporablja jih ali oni uporabljajo njega) |
| LCOM4 | CK | `ckgo` | Hitz & Montazeri [4]: število povezanih komponent grafa metod (povezava = skupno polje ali klic); 1 = kohezivno |

CC iz `ckgo` se s SonarQube ujema v vseh 63 datotekah (skupna CC 492 = 492).

## 3. Mejne vrednosti

| Metrika | Nizko | Zmerno | Visoko | Zelo visoko | Vir |
|---|---|---|---|---|---|
| CC (funkcija) | 1–10 | 11–20 | 21–50 | > 50 | [1] |
| WMC (razred) | ≤ 14 | 15–31 | 32–47 | > 47 | [2], Java |
| CBO (razred) | ≤ 5 | 6–14 | > 14 | — | spodnja meja [3a], zgornja [3b] |
| LCOM4 (razred) | 1 | 2 | ≥ 3 | — | [4] |

**Viri**
1. T. J. McCabe, »A Complexity Measure«, *IEEE Trans. Softw. Eng.*, SE-2(4), 1976, str. 308–320; lestvica tveganja: Software Engineering Institute (CMU), *C4 Software Technology Reference Guide*, 1997.
2. M. Lanza, R. Marinescu, *Object-Oriented Metrics in Practice*, Springer, 2006 (statistične meje za Javo in C++).
3. a) L. H. Rosenberg, L. E. Hyatt, »Software Quality Metrics for Object-Oriented Environments«, *Crosstalk*, NASA SATC, 1997; b) H. A. Sahraoui, R. Godin, T. Miceli, »Can Metrics Help to Bridge the Gap Between the Improvement of OO Design Quality and Its Automation?«, *Proc. ICSM*, 2000.
4. M. Hitz, B. Montazeri, »Measuring Coupling and Cohesion in Object-Oriented Systems«, *Proc. Int. Symposium on Applied Corporate Computing*, 1995.
5. S. R. Chidamber, C. F. Kemerer, »A Metrics Suite for Object Oriented Design«, *IEEE Trans. Softw. Eng.*, 20(6), 1994, str. 476–493.

**Odvisnost od jezika**
- Za Go ni objavljenih mej CK. Uporabili smo javanske, ker je `Handler` po vlogi enak javanskemu kontrolerju. Za C++ je meja WMC precej višja (> 108).
- Go nima izjem, zato vsak `if err != nil` poveča CC za 1. Takih preverjanj je 133, kar je 34 % vseh odločitev. Meje SEI so zato za Go stroge.

## 4. Rezultati

**Obseg:** 3.296 NCLOC, 98 funkcij.
- 91 % kode je v `httpapi`.
- Največja paketa sta `quizzes` (949 NCLOC, CC 148) in `attempts` (564 NCLOC, CC 98). Skupaj imata polovico vse CC.

**Funkcije po CC**

| Raven | Število | Delež |
|---|---:|---:|
| Nizko | 82 | 84 % |
| Zmerno | 14 | 14 % |
| Visoko | 2 | 2 % |
| Zelo visoko | 0 | 0 % |

- Visoko tveganje imata `questions.Handler.UpdateQuestion` (CC 21) in `attempts.Handler.UpdateAttemptStatus` (CC 21).
- Med 16 funkcijami z zmernim ali visokim tveganjem je 13 metod `Handler`.
- Mediana CC je 3.

**Razredi**

| Razred | Metode | WMC | CBO | LCOM4 |
|---|---:|---|---|---|
| `quizzes.Handler` | 18 | 120 zelo visoko | 36 visoko | 1 nizko |
| `attempts.Handler` | 10 | 93 zelo visoko | 19 visoko | 1 nizko |
| `users.Handler` | 11 | 55 zelo visoko | 23 visoko | 1 nizko |
| `questions.Handler` | 5 | 50 zelo visoko | 13 zmerno | 1 nizko |
| `quizzes.LeaderboardHub` | 7 | 23 zmerno | 2 nizko | 1 nizko |
| `config.Config` | 2 | 2 nizko | 0 nizko | 2 zmerno |

Pri `Handler`-jih je CBO sestavljen skoraj v celoti iz podatkovnih tipov: DTO-jev iz `shared` ter parametrov in vrstic iz `sqlc`. Edini tip z vedenjem je `sqlc.Queries`.

## 5. Odgovori na vprašanja GQM

**V1 – Kako obsežna je koda in kje je skoncentrirana?**
Zaledje je majhno. Koda in kompleksnost sta skoncentrirani v paketih `quizzes` in `attempts`, kjer je tveganje pri spremembah največje.

**V2 – Ali so funkcije dovolj enostavne za razumevanje in testiranje?**
Večinoma da: 84 % funkcij ima nizko tveganje. Izstopata `UpdateQuestion` in `UpdateAttemptStatus`, ki v eni funkciji združujeta validacijo, preverjanje stanja in transakcijo. Okoli tretjina CC izhaja iz idiomatskega obravnavanja napak v Go.

**V3 – Ali so razredi primerne velikosti in imajo eno odgovornost?**
Ne. Vsi štirje `Handler`-ji imajo zelo visok WMC (50–120), ker en tip zbere vse končne točke paketa. LCOM4 = 1 kaže na kohezijo le zato, ker si metode delijo dostop do baze. `LeaderboardHub` in `Config` sta primerne velikosti.

**V4 – Ali sprememba v enem razredu ostane lokalna?**
Delno. `Handler`-ji drug drugega ne uporabljajo. Zaradi visokega CBO (13–36) pa se sprememba DTO-ja ali sheme baze razširi v vse domenske pakete; najbolj izpostavljen je `quizzes.Handler`.

## 6. Primerjava z modelom kakovosti

Primerjava upošteva rezultate te naloge in [naloge 8](../../ZK_naloga8/patrik/POROCILO.md).

| Metrika iz modela | Rezultat naloge 8 | Odločitev | Razlog |
|---|---|---|---|
| E1 Modularnost – kršitve arhitekturnih pravil | 2 kršitvi (frontend) ❌ | **Ohranjena** | Našla je kršitve v `next/src`, ki jih CBO (samo Go) ne zazna. CBO jo dopolnjuje: pravilu »domenski paketi se ne uvažajo med seboj« ustrezata 0 kršitev v E1 in odsotnost sklopljenosti med `Handler`-ji. |
| E2 Ponovna uporabnost – kršitve linterjev | 0 ✅ | **Izločena** | Ne razlikuje: koda brez kršitev ima hkrati zelo visok WMC in CBO. O strukturi kode ne pove ničesar. |
| E3 Analizabilnost – popolnost dnevnika napak | 0 % ❌ | **Izločena** | Ročni pregled, ne metrika, izmerljiva s statično analizo. Analizabilnost bolje meri CC. |
| E4 Spremenljivost – podvojena koda | 4,13 % ⚠️ | **Ohranjena** | Podvajanje je v `Handler`-jih, kjer sta tudi najvišja WMC in CBO. SonarQube za Go izmeri 7,5 %. |
| E5 Preizkusljivost – pokritost s testi | 13,6 % ❌ | **Ohranjena** | CC pove, koliko testov potrebuje metoda, pokritost pa, ali obstajajo. Od 14 funkcij v `httpapi` s CC > 10 ima teste le `UpdateAttemptStatus` (93,9 %), ostalih 13 ima pokritost 0 %. Med njimi je tudi `UpdateQuestion` (CC 21). |
| — | — | **Dodane: NCLOC, CC, WMC, CBO, LCOM4** | Model ni imel metrik velikosti, kompleksnosti in sklopljenosti razredov, zato ni pokazal, *kje* je vzdrževanje drago. Te metrike pokažejo štiri `Handler` tipe in dve metodi z visoko CC. |
