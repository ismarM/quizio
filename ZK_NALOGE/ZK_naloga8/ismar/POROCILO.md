# Naloga 8 – Presoja kakovosti programske rešitve Quizio

**Izvajalec:** Ismar · **Izvedba in končna revizija:** 9. 12. 2026 · **Skupna ocena: FAIL**

## 1. Namen in podlaga presoje

Izvedel sem meritve po [specifikaciji Naloge 7](../../ZK_naloga7/ismar/POROCILO.md) ter ocenil
tri izbrane karakteristike in vseh sedem metrik. Poročilo pokriva izvedbo in zaključek presoje,
ki sledita načrtovanju iz Naloge 7. Aplikacijske kode, izvirne specifikacije in pragov nisem spreminjal.
Pri delu sem uporabil agenta UI; [dejanski pogovor in omejitve izvoza](POGOVOR_Z_AGENTOM.md)
so priloženi. Ohranil sem tudi neuspešne in neveljavne teke.

PASS pomeni izpolnitev vseh pogojev metrike, FAIL dokazano kršitev, INVALID pa neveljavno ali
neodločeno meritev. Za karakteristiko skupaj presodim njene metrike. V skupni oceni ima FAIL
prednost pred INVALID; brez FAIL in ob vsaj eni INVALID je presoja nedokončana. PASS zahteva
uspeh vseh sedmih metrik. Število uspešnih metrik ni utežena ocena celotnega produkta in ne
pomeni popolne skladnosti s standardom ISO. Izvor pragov: [A] dokumentirana številčna zahteva,
[B] izpeljava iz kvalitativne zahteve, [C] projektni sprejemni kriterij iz Naloge 7.

## 2. Okolje in izvedba

Commit: `86fcb6f0e53c0c4708da90590bed99525695a390`. Lokalni Linux, AMD Ryzen 7 8845HS w/ Radeon 780M Graphics, 16 logičnih jeder,
30.6 GiB RAM. Node v24.22.2, PostgreSQL 16.13, Next.js 16.2.6
v produkcijskem načinu, Playwright 1.64.1/Chromium 156.0.8078.4 in k6 2.3.0.
Go je tekel s `TZ=UTC`, skladno z uro baze. Različice Go, Docker in preostali podatki so v
[okolju revizije](dokazila/review/original/okolje.json).

Za meritve sem uporabil samo namenski lokalni bazi, obe na migraciji 4 brez dirty:

| Namen | Baza | Go | Frontend |
|---|---|---|---|
| Funkcionalne, varnostne, CA-1 in TB-1 | `quizio_ismar_e2e` | 18081 | 3001 |
| Nova ponovitev TB-2 z natančnim semenom | `quizio_ismar_n8_clean` | 18082 | 3002 |

Starih podatkov nisem brisal. Brisanje v pozitivnih kontrolah IN-1 se nanaša samo na nove testne
objekte, ustvarjene za te kontrole. Nove baze ne pripravljam s purge; če že obstaja, priprava
zavrne ponovno inicializacijo. Za prijavo uporabljam obstoječa namenska računa iz Naloge 5;
novih Firebase računov nisem ustvarjal. Firebase ostaja zunanja odvisnost.

## 3. Končna tabela metrik

| Metrika | Izmerjeno | Nespremenjeni kriterij | Ocena |
|---|---|---|---|
| [FC-1](dokazila/review/original/FC-1.json) | 11/11 vektorjev (Go in UI) | 100 %; ≥ 10 vektorjev; toleranca 1e-9 samo pri decimalnem primeru [C] | **PASS** |
| [FC-2](dokazila/review/original/FC-2.json) | 15/15 scenarijev (3 × 5) | 5/5 scenarijev v vsaki od 3 ponovitev [B] | **PASS** |
| [TB-1](dokazila/TB-1.json) | 150 dogodkov; največja konservativna zgornja meja 154,95 ms | vsak dogodek ≤ 200 ms [A] | **PASS** |
| [TB-2](dokazila/review/clean/TB-2.json) | p95 stabilne faze: 1376,95, 1425,32, 1494,93 ms | stabilni p95 ≤ 500 ms, napake < 1 %, 0 prekinjenih/izpuščenih iteracij [C] | **FAIL** |
| [CA-1](dokazila/review/original/CA-1.json) | p95: 78,97, 158,66, 76,07 ms; 150/150 zaključkov; V = 0 | N = 50 [C], uspešnost 100 %, V = 0 [B], p95 ≤ 1000 ms [C] | **PASS** |
| [AU-1](dokazila/review/original/AU-1.json) | 10/10 zavrnitev; 3/3 kontrole | 100 % zavrnjenih [B]; časovno okno ±10 s [A]; vse kontrole 2xx | **PASS** |
| [IN-1](dokazila/review/original/IN-1.json) | 38/38 zavrnitev; 19/19 kontrol | 100 % pravilno zavrnjenih brez spremembe stanja [B]; vse kontrole 2xx | **PASS** |

Pri TB-1 velja navedena ocena za dokumentirano natančnejšo metodo; nova ponovitev prvotne
metode je ostala neodločena. Pri TB-2 velja odločitev za novo bazo z desetimi kvizi.

## 4. Ključne ugotovitve in prilagoditve

**FC-1 in FC-2.** Vseh 11 točkovalnih vektorjev se ujema z neodvisnimi pričakovanji, tudi pri
razvrstitvi in odgovoru tujega vprašanja. Predpostavka Naloge 7, da UI oblikuje točke na eno
decimalko, ni držala: prikaz je `0.6000000000000001/0.6000000000000001`. Odmik od 0,6 je približno
1,11 × 10⁻¹⁶, torej manjši od že določene tolerance 1e-9. Zato numerični kriterij uspe;
berljivost prikaza je ločena omejitev, ki je ne skrivam z zaokroževanjem. FC-2 je izpolnil vseh
pet scenarijev v vsaki od treh ponovitev, vključno s strežniško uro in odsekanjem sekund v API-ju.

**TB-2 – kateri p95 odloča.** Ponovni pregled izvirne Naloge 7 potrdi primarni p95 **stabilne
faze pri 50 VU**; p95 celotnega obremenitvenega teka je izrecno dopolnilni. Specifikacije nisem
obrnil na podlagi drugačnega povzetka. Ohranil sem oba izračuna in odločitev po obeh; spodaj oba
presegata 500 ms, zato razlika v razlagi ne spremeni izida.

| Ponovitev v novi bazi | p95 stabilne faze – primarni | p95 celotnega bremena – dopolnilni | Napake zahtev (delež) | Prekinjene / izpuščene iteracije | Ocena po obeh p95 |
|---|---|---|---|---|---|
| 1 | 1376,95 ms | 1324,32 ms | 0/3861 (0,00 %) | 0/0 | FAIL / FAIL |
| 2 | 1425,32 ms | 1421,54 ms | 2/3833 (0,05 %) | 0/0 | FAIL / FAIL |
| 3 | 1494,93 ms | 1530,33 ms | 6/3733 (0,16 %) | 0/0 | FAIL / FAIL |

Nova baza je vsebovala točno 10 objavljenih kvizov `LT Quiz 01`–`10`, vsak s 3 vprašanji in 4
odgovori na vprašanje, vrednostmi 1, 2 in 3, pravilnim odgovorom B ter omejitvijo 10 minut.
Uporabil sem izvirno Patrikovo seme brez TRUNCATE; prilagojen je le e-poštni naslov običajnega
uporabnika na obstoječi namenski račun Ismar. Identiteta prijave zato ni ista kot pri Patriku,
vsebina in obseg kvizov pa sta enaka. [Popis pred](dokazila/review/clean-setup/setup.json) in
[popis po treh tekih](dokazila/review/clean/dataset-after.json) se ujemata.

Prejšnji trije veljavni teki na večji bazi z 84 objavljenimi kvizi ostajajo ločeno shranjeni;
niso združeni z novimi. Tudi nova ponovitev ni izpolnila časovnega kriterija. Meritev zato ne
dokazuje, da je bil večji nabor podatkov edini vzrok zakasnitve; vzroka brez profiliranja ne določam.

**TB-1 – ponovitev brez dodatnega opazovalca.** Prvotno metodo sem ponovno izvedel v celoti:
3 × 50 dogodkov, začetne lestvice 10, 50 in 100, brez dodatnega SQL-sprožilca. Zgornja meja meri
od pošiljanja zaključka do SSE, spodnja od prejema obvestila baze do SSE. PASS zahteva zgornjo
mejo ≤ 200 ms, FAIL spodnjo > 200 ms; vmes je rezultat neodločen.

V novi seriji sta bila **2 od 150** vzorcev neodločena: velikost 50, vzorec 39: [110,68; 207,65] ms; velikost 100, vzorec 47: [116,57; 340,04] ms.
Serije nisem ponavljal, da bi izbral uspešnejšo. Pravilo izbire dokazila je bilo določeno pred
končno odločitvijo: odločljiva prvotna metoda bi bila primarna ne glede na PASS/FAIL; ob INVALID
ostane veljavno natančnejše merjenje. To uporablja čas opazovalca pred commitom in konservativno
kalibracijo ur, ne spremeni praga 200 ms. Njegov strošek in predpostavke so omejitev rezultata.
Podrobnosti, izračuni in vsi prvotni vzorci so v [tehnični prilogi](PRILOGA_METODOLOGIJA.md).

**CA-1, AU-1 in IN-1.** CA-1 je v vseh treh ponovitvah uspešno zaključil 50 poskusov brez
kršitev podatkov in pod mejo p95 1000 ms. AU-1 je zavrnil vseh 10 ponarejenih zahtev, vse tri
veljavne kontrole so uspele. IN-1 je pravilno zavrnil vseh 38 kombinacij in uspešno izvedel
19 administratorskih kontrol. Pri varnostnih ponovitvah sem poleg odzivov shranil tudi dejanska
stanja pred/po, da je mogoče zgoščene vrednosti ponovno izračunati. Podpisov, piškotkov in gesel
ne objavljam. Obravnavano je šest tabel, relevantnih za te operacije; referenčna Category ni v
varnostnem posnetku. Gre za presojo izbranih primerov, ne celovit varnostni pregled.

## 5. Vrednotenje karakteristik in zaključek

| Karakteristika | Izpolnjene metrike | Ocena |
|---|---|---|
| Funkcionalna ustreznost | 2/2 | **PASS** |
| Učinkovitost delovanja | 2/3 | **FAIL** |
| Varnost | 2/2 | **PASS** |

**Končni izid je FAIL: šest metrik uspe, TB-2 ne.** Funkcionalna pravilnost in izbrane
varnostne zahteve so izpolnjene; učinkovitost delovanja je delno ustrezna, ker stran `/quizzes`
pri predpisani obremenitvi ne dosega odzivnostnega kriterija. Pragov nisem spreminjal. V primerjavi
s prvo izvedbo se končne oznake niso spremenile, posamezne izmerjene vrednosti pa so nove.
Priporočam ločeno profiliranje poti BFF in preverjanja seje; aplikacijskih popravkov med presojo
nisem izvajal.

Neodvisni izračun v Pythonu je opravil **2170 preverjanj** iz dejanskih časovnih
vzorcev, odzivov, ohranjenih vrstic baze in surovih stanj, brez uporabe aplikacijske funkcije
za točkovanje. [Revizijski zapis](dokazila/review/verification.json) povezuje končne metrike z
dokazili. To je ločen izračun istega asistenta, ne druga oseba ali zunanji laboratorij.

## 6. Preostale omejitve in oddaja

- Rezultati veljajo za navedeni lokalni stroj, kjer so tekle tudi druge obstoječe storitve.
- TB-1 ostaja podprt z instrumentirano metodo; neodločene ponovitve prvotne metode ne štejem kot PASS.
- TB-2 uporablja eno Firebase sejo za vse VU in vključuje zunanjo storitev. Aktivnih 50 VU podpira
  konfiguracija scenarija in gosto vzorčenje pri zahtevah, ne neprekinjeno sistemsko sledenje.
- CA-1 obremenjuje Go neposredno, ne celotnega BFF/Firebase; preverjen je cilj 50 uporabnikov,
  ne največja zmogljivost. FC-1 pokriva samo Chromium in izbrane vektorje.
- Dokazila so zapisi odjemalskega merilnika, ne paketni zajem omrežja. Brez zasebne konfiguracije
  ni mogoče ponovno preveriti samih HMAC-podpisov; odgovori in stanja so javno preverljivi.
- Pogovor vsebuje samo dejansko razpoložljiva sporočila in zapise orodij z jasno navedenim obsegom;
  morebitnih manjkajočih vsebin nisem rekonstruiral.

Za oddajo priložim to poročilo, [tehnično prilogo](PRILOGA_METODOLOGIJA.md),
[dokazila](dokazila/README.md), [navodila in skripte](README.md) ter
[pogovor z agentom](POGOVOR_Z_AGENTOM.md). Poročilo o neuspešni presoji je veljaven rezultat
izvedene naloge. Omejitve so razkrite; ne trdim, da je Quizio dosegel vse kakovostne zahteve.

Viri: [moja Naloga 7](../../ZK_naloga7/ismar/POROCILO.md),
[Patrikova specifikacija Naloge 4](../../ZK_naloga4/patrik/load_test_spec.md),
`testing/system_testing/seed/seed.sql`, zahteve projekta `docs/features.md`,
`docs/ARCHITECTURE.md` in `docs/Quizio_SAD.docx`. Podpis HMAC in izhodišča infrastrukture ponovno
uporabim iz svojega dela za Naloge 4–6; prispevki so podrobneje navedeni v README.
