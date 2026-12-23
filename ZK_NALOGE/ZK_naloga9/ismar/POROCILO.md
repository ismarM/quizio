# Naloga 9 – Programske metrike in GQM

Ismar · Quizio · 23. 12. 2026 · revizija `a5b5b7d`

## 1. Cilj in povezava z Nalogo 7

Iz [svojega modela kakovosti](../../ZK_naloga7/ismar/POROCILO.md) sem izbral **funkcionalno ustreznost**, natančneje **funkcionalno pravilnost**. Pri rezultatu kviza je pomembno, kateri odgovor se točkuje in do kdaj ga strežnik sprejme. V kodi lahko preverim prisotnost teh pravil. Za potrditev dejanskega rezultata potrebujem še izvajanje testov.

| Sestavina cilja GQM | Opredelitev |
|---|---|
| Namen | Preveriti sledljivost izbranih pravil do kode in določiti vrstni red pregleda pred spremembo. |
| Težava | Sprememba točkovanja ali obravnave izteka lahko povzroči napačen rezultat ali prepozno sprejet odgovor. |
| Predmet | Strežniška koda Go projekta Quizio s poudarkom na točkovanju, lestvici in poskusih. Ročno preverim tudi pripadajoče pogoje SQL. |
| Zorni kot | Razvijalec, ki pripravlja spremembo in izbira regresijske teste. |

## 2. Vprašanja in preverjanje metrik

| Vprašanje | Metrika in izvedljivost | Kaj lahko sklepam |
|---|---|---|
| V1. Za koliko izbranih pravil FC-1 in FC-2 najdem ustrezen pogoj ali izračun? | S = število pravil z najdenim izrazom / število pregledanih pravil. Za vsako vrstico spodnjega seznama ročno preverim izraz in njegov učinek. | Neposredno merim prisotnost pravil v izbranem vzorcu. |
| V2. Kje je pri obdelavi rezultatov in poskusov največ odločitev? | CC iz sintaktičnega drevesa vsake funkcije. | Več razvejitev zahteva pregled več poti. CC ne pove, ali je pogoj pravilen. |
| V3. Kateri tipi imajo največ metod in kje se sešteje največ kompleksnosti? | NOM prešteje deklarirane metode, WMC sešteje njihove CC. | Ločim obseg od zahtevnosti posamezne metode. |
| V4. Kateri tipi so povezani z največ drugimi tipi in kje so metode razdeljene v ločene skupine? | CBO iz razrešenih tipov in LCOM4 iz grafa metod. | Prva mera pokaže širino povezav, druga povezanost znotraj tipa. Obe usmerjata pregled sprememb. |

**Primerjava z Nalogo 7.** Ohranil sem vsebino FC-1 (točke in razvrstitev) in FC-2 (strežniški rok). Izločil sem njuni izvedbeni razmerji A/B in A/5 iz statičnega merjenja, ker zahtevata dejanske rezultate testnih vektorjev oziroma petih časovnih scenarijev. Dodal sem S za sledljivost in CC, NOM, WMC, CBO ter LCOM4 za oceno zahtevnosti pregleda. TB-1 in TB-2 zahtevata merjenje zakasnitev, CA-1 sočasno obremenitev, AU-1 in IN-1 pa preverjanje pristnosti in pooblastil. Teh pet metrik je zunaj izbrane podkarakteristike. Nobene izvirne številčne metrike nisem prenesel nespremenjene.

## 3. Meritev in izračun

Uporabil sem [Patrikov analizator ckgo](../patrik/ckgo/main.go) iz skupnega repozitorija. Meritve sem izvedel na novo. Orodje prek go/packages razreši tipe in pregleda sintaktična drevesa paketov `backend/internal/...` in `backend/cmd/...`. Izključene so testne datoteke, različice s končnico `-faulty.go`, generirani sqlc in dokumentacija. Tipi sqlc lahko še vedno nastopajo kot odvisnosti analizirane kode. Frontend ni del meritve. Go nima klasičnih razredov, zato kot razred obravnavam imenovani tip z metodami. Samostojna funkcija dobi CC, k WMC ne prispeva.

| Mera | Izračun v uporabljeni izvedbi |
|---|---|
| NOM (obseg) | Število deklariranih metod s sprejemnikom danega tipa. Za obseg celote štejem vse imenovane funkcije in metode, vsako enkrat. |
| CC | Osnova 1. Prištejem po 1 za vsak if, for oziroma range, vsak case v switch brez default ter vsak logični IN ali ALI. Veje select ne štejejo. Odločitve anonimnih funkcij pripadajo zunanji funkciji. |
| WMC | Vsota CC metod istega tipa. Utež metode je njen CC. |
| CBO | Število različnih drugih projektnih tipov, ki jih tip uporablja ali ki uporabljajo njega. Upoštevajo se polja, podpisi in telesa metod. Obe smeri združim, ponovitve in lastni tip izločim. Uporabim polje cbo, ki izključi zunanje knjižnice. |
| LCOM4 | Število povezanih komponent grafa metod. Metodi povežem, če uporabljata isto polje sprejemnika ali ena kliče drugo. Gre za različico Hitz–Montazeri iz družine mer kohezije LCOM. |

### Pragovi tveganja

**Omejitev pri oddaji.** Prosojnic predavanj v repozitoriju nisem našel. Za primerljivost sem uporabil [lestvico iz Patrikovega poročila, §3](../patrik/POROCILO.md#3-mejne-vrednosti). Ujemanje s predavanji je treba še potrditi. Zlasti pragovi WMC izhajajo iz Jave. V Go lahko funkcije zunaj tipov znižajo WMC, skupni sprejemnik številnih poti HTTP pa ga zviša. Ocene so orientacijske za pregled znotraj projekta.

| Mera | Nizko | Zmerno | Visoko | Zelo visoko |
|---|---:|---:|---:|---:|
| CC | 1–10 | 11–20 | 21–50 | ≥51 |
| WMC | ≤14 | 15–31 | 32–47 | ≥48 |
| CBO | 0–5 | 6–14 | ≥15 | – |
| LCOM4 | 1 | 2 | ≥3 | – |

Metodi pripišem raven CC. Za tip kot prioriteto pregleda uporabim najvišjo od treh ravni CK. To je moje pravilo združevanja. NOM in S poročam opisno, saj zanju nimam utemeljenih mej.

## 4. Rezultati in odgovori

### V1 – Sledljivost pravil

| Pravilo | Najden dokaz v backendu | Prisotno |
|---|---|---|
| FC-1. Maksimum vključuje vrednost vsakega vprašanja. | [ScoreAttempt](../../../backend/internal/httpapi/shared/scoring.go#L12) prišteje vrednost pred zanko čez odgovore. | da |
| FC-1. Napačen odgovor ne prinese točk. | V isti funkciji se nepravilni odgovor preskoči s continue. | da |
| FC-1. Pravilni odgovor mora pripadati vprašanju. | Pred prištevanjem se primerjata ID vprašanja odgovora in ID vprašanja oddaje. | da |
| FC-1. Več točk ima prednost, pri izenačenju odloča krajši znani čas. | [SortLeaderboardEntries](../../../backend/internal/httpapi/shared/scoring.go#L36) primerja točke padajoče in nato čas naraščajoče. | da |
| FC-2. Ob izteku se posodobitev zavrne. | [UpdateAttemptStatus](../../../backend/internal/httpapi/attempts/update_attempt_status.go#L63) vrne HTTP 409 tudi ob neaktivnem poskusu. [SQL](../../../backend/internal/db/queries/queries.sql#L274) zahteva strogo manjši čas od roka. | da |
| FC-2. Zaključek ob izteku uporabi omejitev kviza. | [FinalizeAttemptIfExpired](../../../backend/internal/db/queries/queries.sql#L282) ob doseženem roku odprtemu poskusu nastavi čas na omejitev. | da |

**S = 6/6 = 100 %** za teh šest pravil. S tem še nisem preveril ujemanja z uporabniškim vmesnikom, samodejnega zaključka brez zahtev ali sočasnega zapisa ob izteku. Posebej bi testiral oddajo tik pred rokom, točno ob njem in tik za njim.

### V2 – Zahtevnost poti

Med **98 deklaracijami** je 45 samostojnih funkcij in 53 metod. Nizko tveganje ima 82 deklaracij, zmerno 14, visoko 2 in zelo visoko 0. [Celotna tabela vsebuje vseh 98 enot z datoteko in vrstico](funkcije.csv).

| Izbrane enote | CC | Tveganje |
|---|---:|---|
| attempts.Handler.UpdateAttemptStatus | 21 | visoko |
| questions.Handler.UpdateQuestion | 21 | visoko |
| attempts.Handler.GetAttemptStatus | 13 | zmerno |
| attempts.Handler.FinishAttempt | 11 | zmerno |
| shared.ScoreAttempt | 6 | nizko |
| shared.SortLeaderboardEntries | 4 | nizko |

Najprej bi pregledal UpdateAttemptStatus, saj združi preverjanje stanja poskusa, roka in veljavnosti odgovorov. UpdateQuestion je po CC izenačena, a manj neposredno povezana z iztekom. Ročna kontrola za ScoreAttempt da 1 + 3 zanke + 2 pogoja = 6. Tudi pri tem nizkem CC bi preveril pravilen odgovor drugega vprašanja, saj je ravno druga kontrola ključna za pravilnost.

### V3 in V4 – Obseg, kompleksnost in povezave

| Tip | NOM | WMC | CBO | LCOM4 | Skupna prioriteta |
|---|---:|---|---|---|---|
| quizzes.Handler | 18 | 120 zelo visoko | 36 visoko | 1 nizko | zelo visoko |
| attempts.Handler | 10 | 93 zelo visoko | 19 visoko | 1 nizko | zelo visoko |
| users.Handler | 11 | 55 zelo visoko | 23 visoko | 1 nizko | zelo visoko |
| questions.Handler | 5 | 50 zelo visoko | 13 zmerno | 1 nizko | zelo visoko |
| quizzes.LeaderboardHub | 7 | 23 zmerno | 2 nizko | 1 nizko | zmerno |
| config.Config | 2 | 2 nizko | 0 nizko | 2 zmerno | zmerno |

**V3.** quizzes.Handler ima največ metod in najvišji WMC. Na metodo pride povprečno 120/18 ≈ 6,7. Pri attempts.Handler je povprečje 93/10 = 9,3. Pri spremembi časovnika bi zato dal prednost pregledu slednjega.

**V4.** Najširše povezave ima quizzes.Handler s 36 tipi. Pred spremembo njegovega vmesnika bi pregledal seznam povezanih tipov v JSON. Edino config.Config ima dve ločeni skupini metod. Ker ima samo dve metodi in WMC 2, ga zgolj zaradi LCOM4 ne bi razdelil. Tudi LCOM4 = 1 pri vseh štirih tipih Handler ne zagotavlja ene odgovornosti. Že skupno polje za dostop do baze lahko med seboj poveže metode z različnimi nalogami.

## 5. Ponovitev

Iz korena repozitorija zaženi `sh ZK_NALOGE/ZK_naloga9/ismar/izmeri.sh`. Potrebna sta Go z možnostjo uporabe različice 1.26.12 in Python 3. Prvi zagon lahko prenese odvisnosti. [Skripta](izmeri.sh) zgradi ckgo v začasni mapi. [Obdelava](analiza.py) za vsak tip preveri število metod, vsoto CC, dolžino seznama povezav in število skupin metod. Ustvari [meritve JSON](meritve.json), [tabelo funkcij](funkcije.csv) in [tabelo tipov](tipi.csv). Dva zaporedna zagona sta dala vse tri datoteke z enakimi kontrolnimi vsotami. V1 se ponovi ročno po povezavah iz tabele. Ob spremembi pragov v slovarju `limits` je treba osvežiti tudi tabele in besedilo poročila.
