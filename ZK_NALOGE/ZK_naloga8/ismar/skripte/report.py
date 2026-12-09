"""Produce concise report and technical appendix from the independent audit and raw evidence."""
import json,math
from pathlib import Path
H=Path(__file__).resolve().parents[1];D=H/'dokazila';R=D/'review/original';C=D/'review/clean'
def read(p):return json.loads(Path(p).read_text())
def num(n):return '–' if n is None else f'{n:.2f}'.replace('.',',')
a=read(D/'review/verification.json');m=a['metrics'];fc=read(R/'FC-1.json');fc2=read(R/'FC-2.json');ca=read(R/'CA-1.json');tb=read(D/m['TB-1']['source']);original=read(R/'TB-1.json');env=read(R/'okolje.json');load=a['load_clean'];oldload=a['load_old'];setup=read(D/'review/clean-setup/setup.json')
maxrefined=max(x['refined_upper_ms'] for s in read(D/'TB-1.json')['series'] for x in s['samples']);undecided=a['original_tb1_undecided']
values={'FC-1':f"{fc['passed']}/11 vektorjev (Go in UI)",'FC-2':'15/15 scenarijev (3 × 5)','TB-1':f'150 dogodkov; največja konservativna zgornja meja {num(maxrefined)} ms','TB-2':'p95 stabilne faze: '+', '.join(num(r['stable_p95_ms']) for r in load['rounds'])+' ms','CA-1':'p95: '+', '.join(num(r['latency']['p95']) for r in ca['rounds'])+' ms; 150/150 zaključkov; V = 0','AU-1':'10/10 zavrnitev; 3/3 kontrole','IN-1':'38/38 zavrnitev; 19/19 kontrol'}
thresholds={'FC-1':'100 %; ≥ 10 vektorjev; toleranca 1e-9 samo pri decimalnem primeru [C]','FC-2':'5/5 scenarijev v vsaki od 3 ponovitev [B]','TB-1':'vsak dogodek ≤ 200 ms [A]','TB-2':'stabilni p95 ≤ 500 ms, napake < 1 %, 0 prekinjenih/izpuščenih iteracij [C]','CA-1':'N = 50 [C], uspešnost 100 %, V = 0 [B], p95 ≤ 1000 ms [C]','AU-1':'100 % zavrnjenih [B]; časovno okno ±10 s [A]; vse kontrole 2xx','IN-1':'100 % pravilno zavrnjenih brez spremembe stanja [B]; vse kontrole 2xx'}
text=f'''# Naloga 8 – Presoja kakovosti programske rešitve Quizio

**Izvajalec:** Ismar · **Izvedba in končna revizija:** 9. 12. 2026 · **Skupna ocena: {a['overall']}**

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

Commit: `{env['commit']}`. Lokalni Linux, {env['cpu']}, {env['logicalCPUs']} logičnih jeder,
{env['ramBytes']/1024**3:.1f} GiB RAM. Node {env['node']}, PostgreSQL 16.13, Next.js 16.2.6
v produkcijskem načinu, Playwright {env['playwright']}/Chromium {env['chromium']} in k6 2.3.0.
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
'''
for k in ['FC-1','FC-2','TB-1','TB-2','CA-1','AU-1','IN-1']:text+=f"| [{k}](dokazila/{m[k]['source']}) | {values[k]} | {thresholds[k]} | **{m[k]['status']}** |\n"
text+='''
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
'''
for r in load['rounds']:text+=f"| {r['round']} | {num(r['stable_p95_ms'])} ms | {num(r['full_run_p95_ms'])} ms | {r['request_errors']}/{r['requests']} ({num(r['error_rate']*100)} %) | {r['interrupted']}/{r['dropped']} | {r['status']} / {r['audited_full_run_decision']} |\n"
text+='''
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

'''+f"V novi seriji sta bila **{len(undecided)} od 150** vzorcev neodločena: "+'; '.join(f"velikost {x['initial']}, vzorec {x['index']}: [{num(x['lower_ms'])}; {num(x['upper_ms'])}] ms" for x in undecided)+'''.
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
'''
for name,keys in {'Funkcionalna ustreznost':['FC-1','FC-2'],'Učinkovitost delovanja':['TB-1','TB-2','CA-1'],'Varnost':['AU-1','IN-1']}.items():text+=f"| {name} | {sum(m[k]['status']=='PASS' for k in keys)}/{len(keys)} | **{a['characteristics'][name]}** |\n"
text+=f'''
**Končni izid je {a['overall']}: šest metrik uspe, TB-2 ne.** Funkcionalna pravilnost in izbrane
varnostne zahteve so izpolnjene; učinkovitost delovanja je delno ustrezna, ker stran `/quizzes`
pri predpisani obremenitvi ne dosega odzivnostnega kriterija. Pragov nisem spreminjal. V primerjavi
s prvo izvedbo se končne oznake niso spremenile, posamezne izmerjene vrednosti pa so nove.
Priporočam ločeno profiliranje poti BFF in preverjanja seje; aplikacijskih popravkov med presojo
nisem izvajal.

Neodvisni izračun v Pythonu je opravil **{a['checks_count']} preverjanj** iz dejanskih časovnih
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
'''
(H/'POROCILO.md').write_text(text)
p='''# Tehnična priloga – metode, revizija in ohranjeni teki

Glavne ugotovitve so v [poročilu](POROCILO.md). Ta priloga ohranja tehnične podrobnosti brez
ponavljanja v glavnem besedilu.

## 1. Nespremenjena podlaga

Točen zapis primarnega kriterija TB-2 iz Naloge 7:

> '''+a['TB2_specification_quote'].removeprefix('- ')+'''

SHA-256 Naloge 7: `'''+a['specification_sha256']+'''`. Izvirnik ni spremenjen.
Celotno predrevizijsko gradivo je v [arhivu](arhiv_pred_revizijo/POROCILO.md), z izvirnimi
skriptami in manifestom. Revizijski izračun ne spreminja starih JSON ali oznak v arhivu.

## 2. TB-2: vsi veljavni obremenitveni teki

| Nabor | Tek | p95 stabilno, ms | p95 vse breme, ms | Napake / zahteve | Začete / končane iteracije | Prekinjene / izpuščene | Odločitev |
|---|---|---|---|---|---|---|---|
'''
for label,data in [('84 objavljenih – pred revizijo',oldload),('10 kvizov – natančno seme',load)]:
 for r in data['rounds']:p+=f"| {label} | {r['round']} | {num(r['stable_p95_ms'])} | {num(r['full_run_p95_ms'])} | {r['request_errors']}/{r['requests']} | {r['started']}/{r['finished']} | {r['interrupted']}/{r['dropped']} | {r['status']} |\n"
p+='''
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
'''
for s in original['series']:p+=f"| {s['initial']} | {len(s['samples'])} | {' / '.join(num(s['upper'][k]) for k in ['median','p95','max'])} | {' / '.join(num(s['lower'][k]) for k in ['median','p95','max'])} | {s['status']} |\n"
p+='''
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
'''
for s in read(D/'TB-1.json')['series']:p+=f"| {s['initial']} | {len(s['samples'])} | {num(max(x['refined_upper_ms'] for x in s['samples']))} | {s['status']} |\n"
p+='''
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
'''
(H/'PRILOGA_METODOLOGIJA.md').write_text(p)
print('Report and appendix generated; overall',a['overall'])
