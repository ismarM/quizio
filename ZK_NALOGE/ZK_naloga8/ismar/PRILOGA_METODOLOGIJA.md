# Tehnična priloga – metode, revizija in ohranjeni teki

Glavne ugotovitve so v [poročilu](POROCILO.md). Ta priloga ohranja tehnične podrobnosti brez
ponavljanja v glavnem besedilu.

## 1. Nespremenjena podlaga

Točen zapis primarnega kriterija TB-2 iz Naloge 7:

> **Primarni kriterij:** `p95 ≤ 500 ms` v stabilni fazi z 50 VU **[C]**. Za celoten tek (z dvigom in upadom) poročam `p95` ločeno kot dopolnilno statistiko, ki ne odloča.

SHA-256 Naloge 7: `8e5195f1fcc74c3368bbaf84b7b6e3df3f962848b2fcff0c39b042dd12b0ef18`. Izvirnik ni spremenjen.
Celotno predrevizijsko gradivo je v [arhivu](arhiv_pred_revizijo/POROCILO.md), z izvirnimi
skriptami in manifestom. Revizijski izračun ne spreminja starih JSON ali oznak v arhivu.

## 2. TB-2: vsi veljavni obremenitveni teki

| Nabor | Tek | p95 stabilno, ms | p95 vse breme, ms | Napake / zahteve | Začete / končane iteracije | Prekinjene / izpuščene | Odločitev |
|---|---|---|---|---|---|---|---|
| 84 objavljenih – pred revizijo | 1 | 1166,75 | 1165,02 | 0/3951 | 3951/3951 | 0/0 | FAIL |
| 84 objavljenih – pred revizijo | 2 | 1080,51 | 1067,55 | 0/3982 | 3982/3982 | 0/0 | FAIL |
| 84 objavljenih – pred revizijo | 3 | 1230,97 | 1205,51 | 0/3946 | 3946/3946 | 0/0 | FAIL |
| 10 kvizov – natančno seme | 1 | 1376,95 | 1324,32 | 0/3861 | 3861/3861 | 0/0 | FAIL |
| 10 kvizov – natančno seme | 2 | 1425,32 | 1421,54 | 2/3833 | 3833/3833 | 0/0 | FAIL |
| 10 kvizov – natančno seme | 3 | 1494,93 | 1530,33 | 6/3733 | 3733/3733 | 0/0 | FAIL |

Profil ostaja 30 s dviga, 120 s stabilno pri 50 VU, 15 s upada; vsak VU GET `/quizzes` in 1 s
premora. Fazo določi trenutek pošiljanja glede na dejanski začetek scenarija. P95 uporabi vse
zahteve ustrezne faze, vključno z neuspešnimi. P95 vsega bremena vključi dvig/stabilno/upad;
ena označena pripravljalna kontrolna zahteva je izven bremena. Izračun je linearno interpoliran
kot k6. Napaka je HTTP != 200, preusmeritev, omrežna napaka/timeout ali manjkajoč pričakovani kviz.
Kriteriji so p95 ≤ 500 ms, napake < 1 %, nič prekinjenih ali izpuščenih iteracij in veljavno breme.

Pred revizijo so bili ohranjeni tudi neveljavni začetni teki: napaka agregacije gauge ter napačna
časovna referenca faze, ki je vključila setup. Podatki in [obravnava](dokazila/TB2-initial-phase/OBRAVNAVA.json)
ostajajo. Popravki merilnika niso popravki aplikacije. Razliko med časoma pojasnjuje tudi
[uradna dokumentacija k6](https://grafana.com/docs/k6/latest/javascript-api/k6-execution/).
K6 hrani izmerjene čase, kode in zastavice preverjanja, ne celotnega HTML vsakega odgovora;
statistike se lahko ponovno izračunajo, vseh vsebin pa ni mogoče rekonstruirati. Dejanske
omrežne napake so vključene tudi v lastni števec napak in v porazdelitve časov.
Pri pripravi nove baze je po uspešnem semenu nepotreben poskus spremembe GENERATED ALWAYS ID
vrnil 428C9. Ni spremenil podatkov; navadni ID iz semena je ohranjen, vsebina je preverjena bralno.
Napaka in prvotna skripta sta shranjeni v `dokazila/review/clean-setup/`.

## 3. TB-1: prvotna metoda in dopolnilna instrumentacija

Prvotna metoda določi `U = t_sse − t_zahteva`, `L = t_sse − t_obvestilo`.
Velja `L ≤ prava zakasnitev ≤ U`. Vzorec je PASS pri U ≤ 200 ms, FAIL pri L > 200 ms,
sicer INVALID. Izgubljeni dogodek po 2 s je kršitev, odklop razveljavi serijo. Prvi ustrezni
SSE dogodek šteje, začetno stanje in keep-alive ne; podvojitve/združevanja se poročajo.
Zaključki so posamični z razmikom vsaj 1 s. V novi seriji ni bilo manjkajočih, podvojenih ali
združenih dogodkov; dva časovna intervala sta bila neodločena.

| Prvotna metoda – začetna velikost | Vzorci | U: mediana / p95 / max, ms | L: mediana / p95 / max, ms | Ocena |
|---|---|---|---|---|
| 10 | 50 | 118,32 / 122,22 / 152,00 | 107,99 / 110,52 / 113,09 | PASS |
| 50 | 50 | 121,01 / 125,31 / 207,65 | 110,51 / 113,10 / 116,36 | INVALID |
| 100 | 50 | 126,48 / 151,18 / 340,04 | 116,61 / 121,80 / 122,48 | INVALID |

Natančnejša predrevizijska serija uporablja začasni sprožilec, ki zajame čas pred commitom in
ob istem commitu odda namensko obvestilo. Ne nadomesti aplikacijskega sprožilca in ne spreminja
podatkovne logike. Ker je zajeti čas pred commitom, je zakasnitev do SSE konservativna zgornja
meja, ne natančen čas commita. Pred in po vsakem dogodku povežem uro baze z monotonim časom:
pri poizvedbi, ki zajame D med lokalnima a in b, je odmik v `[D−b−1 ms; D−a+1 ms]`.
Nova zgornja meja je `t_sse − D_opazovalca + max(zgornjih odmikov pred/po)`.
Intervala se morata prekrivati; predpostavka je odsotnost nenadnega skoka ure. Dodanih 1 ms na
vsaki strani poveča negotovost, ne sprošča kriterija 200 ms. Strošek opazovalca ostaja omejitev.

| Natančnejša metoda – začetna velikost | Vzorci | Največja nova zgornja meja, ms | Ocena |
|---|---|---|---|
| 10 | 50 | 120,71 | PASS |
| 50 | 50 | 154,95 | PASS |
| 100 | 50 | 128,67 | PASS |

Opazovalec je odstranjen. Pred novo prvotno serijo in po njej je preverjeno, da dodatnega
sprožilca ni. [Nova prvotna serija](dokazila/review/original/TB-1.json) ni izbrisana ali
preimenovana v PASS. Prva prekinjena serija s 149 vzorci ostaja ločeno v
[dokazilu prekinitve](dokazila/TB1-initial-interrupted.json). Odločitev ne temelji na izbiranju
uspešnih vzorcev: prvotna metoda je prednostna, če je odločljiva; ob neodločenosti ostane
celotna natančnejša serija.

## 4. Druga preverjanja in sledljivost

- FC-1 uporablja 11 neodvisnih konstantnih pričakovanj. Cela in binarno natančna števila zahtevajo
  enakost; samo decimalni primer ima toleranco 1e-9. Dva scenarija preverita vrstni red; fiksna
  časa 10 in 20 s sta testna podatka, ne meritev odzivnosti. Odgovor tujega vprašanja je vstavljen
  izključno v izolirani bazi. UI je dejansko prebran in fotografiran v Chromiumu.
- FC-2 ima nove 30-sekundne kvize in realno čakanje. S1 preveri zapis pred iztekom, S2 zavrnitev
  novega odgovora po izteku, S3 opuščen zaključek pri 30 s, S4 interval ure baze okoli ročnega
  zaključka, S5 ponovni začetek. API-sekunde se primerjajo s floor vrednosti baze.
- CA-1 preveri 50 različnih uporabnikov, 50 zaključkov, stanje odgovorov in lestvice, vrstni red,
  največ 1 s za odpošiljanje in p95 ≤ 1000 ms. Node p95 je nearest-rank; pri k6 interpoliran.
  Okno odpošiljanja je odjemalsko, ne dokaz 50 fizično istočasnih povezav.
- AU-1 preveri 10 negativnih primerov in tri veljavne podpise (zdaj, −8 s, +8 s), iz resničnega
  lokalnega neloopback naslova. Preverjanje loopback izjeme in vpliva posredovalnih glav ostaja
  izven dogovorjenega obsega; PASS take morebitne težave ne izključuje.
- IN-1 preveri 9 operacij × 4 veljavne kombinacije akter/vmesnik ter 2 za posebno BFF-pot;
  skupaj 38 negativnih in 19 pozitivnih kontrol. Pri slednji pozitivna kontrola ohrani že
  obstoječo administratorsko vlogo namenskega računa.

Varnostna `states/*.json.gz` so dejanska kanonična stanja šestih tabel, po katerih so poimenovane
zgoščene vrednosti SHA-256. `audit.py` ponovno izračuna hash in primerja vsebino. `http.jsonl`
hrani dejanske odzive API-ja brez podpisov, gesel ali sej. `fixture-audit.json` je naknadni bralni
izpis ohranjenih vrstic, ne rekonstrukcija preteklih omrežnih dogodkov. Stara varnostna dokazila
brez preimage stanj imajo manjšo revizijsko sledljivost; zato sta AU-1 in IN-1 ponovljena.
Samostojen Python izračun preveri tudi vse posamezne latence k6, vzorce VU, števce, numerične
meje, tri ponovitve, izvorne časovne meje TB-1 in odločitve karakteristik.

## 5. Arhiv in ostale omejitve

[Predrevizijski arhiv](arhiv_pred_revizijo/POROCILO.md) ohranja prvotno poročilo, skripte,
pogovor, rezultate in neveljavne teke. Noben neuspešen ali neveljaven tek ni odstranjen.
Popravek opisa vrat v novi metadatoteki `okolje-revised.json` je izrecen: prvotni opis je bil
trdo zapisan na 3001, dejanska nova postavitev uporablja 3002, kot kaže preverjanje živega BFF
in `predpogoji.json`. Izvirni opis ostane shranjen; to ne spremeni merjenih vrednosti.

Ponovljivost je odvisna od zasebne konfiguracije, obstoječih namenskih računov, zunanjega Firebase,
različic in preostale obremenitve stroja. Popolne izolacije CPU, RAM in omrežja ni. Za strogo
primerjavo med stroji ali časovnimi obdobji bi potrebovali nadzorovano okolje. Presoja ne določi
vzroka TB-2 zakasnitve ali popolne največje kapacitete sistema.
