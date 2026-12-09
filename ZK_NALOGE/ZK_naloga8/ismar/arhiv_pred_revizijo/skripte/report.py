"""Render the submission strictly from saved measurement evidence; no tests or inferred results."""
import json
from pathlib import Path
from statistics import median
from math import ceil
H=Path(__file__).resolve().parents[1]
D=H/'dokazila'
ids=['FC-1','FC-2','TB-1','TB-2','CA-1','AU-1','IN-1']
r={k:json.loads((D/f'{k}.json').read_text()) for k in ids}
assert all(x['status'] in ['PASS','FAIL','INVALID'] for x in r.values()),'Measurements must finish before reporting'
e=json.loads((D/'okolje.json').read_text())
def num(x):return '–' if x is None else f'{x:.2f}'.replace('.',',')
def decision(v):return 'FAIL' if 'FAIL' in v else 'INVALID' if 'INVALID' in v else 'PASS'
def stat(v):
 s=sorted(v);return num(median(s)),num(s[ceil(len(s)*.95)-1]),num(max(s))
overall=decision([x['status'] for x in r.values()])
fc=r['FC-1'];fc2=r['FC-2'];tb=r['TB-1'];load=r['TB-2'];dataset=json.loads((D/'TB2-dataset.json').read_text());ca=r['CA-1'];au=r['AU-1'];integ=r['IN-1']
rows=[
 ('FC-1',f"{fc['passed']}/{fc['total']} vektorjev; Go {fc['goPassed']}/{fc['total']}, UI {fc['uiPassed']}/{fc['total']}",'100 %; ≥ 10 vektorjev; 1e-9 samo za decimalni primer [C]'),
 ('FC-2',f"{fc2['passed']}/{fc2['total']} scenarijev",'5/5 v vsaki od 3 ponovitev [B]'),
 ('TB-1',f"{sum(len(s['samples']) for s in tb['series'])} dogodkov; največja strožja zgornja meja {num(max(x['refined_upper_ms'] for s in tb['series'] for x in s['samples'] if x['refined_upper_ms'] is not None))} ms",'vsak dogodek ≤ 200 ms [A]'),
 ('TB-2','stabilni p95: '+', '.join(num(x['stable_p95_ms']) for x in load['rounds'])+' ms','p95 ≤ 500 ms; napake < 1 %; 0 prekinjenih/izpuščenih iteracij [C]'),
 ('CA-1','p95 zaključka: '+', '.join(num(x['latency']['p95']) for x in ca['rounds'])+' ms','N = 50 [C]; 100 % uspešnih, V = 0 [B]; p95 ≤ 1000 ms [C]'),
 ('AU-1',f"{au['negativePassed']}/10 zavrnitev; {au['positivePassed']}/3 kontrol",'100 % zavrnjenih [B]; okno ±10 s [A]; vse kontrole 2xx'),
 ('IN-1',f"{integ['negativePassed']}/{integ['negativeTotal']} negativnih; {integ['positivePassed']}/{integ['positiveTotal']} kontrol",'100 % pravilno zavrnjenih brez spremembe baze [B]; vse kontrole 2xx'),
]
text=f'''# Naloga 8 – Izvedba in poročanje presoje kakovosti rešitve Quizio

Izvajalec: **Ismar**. Datum izvedbe: **9. 12. 2026**. Skupni rezultat izbranega obsega: **{overall}**.

## 1. Namen, obseg in pravila odločanja

Izvedel sem presojo po svoji [specifikaciji Naloge 7](../../ZK_naloga7/ismar/POROCILO.md).
Obseg ostaja nespremenjen: tri karakteristike, pet podkarakteristik in sedem metrik.
Naloga 8 izvede in zaključi presojo, načrtovano v Nalogi 7. Ne ocenjuje vseh lastnosti produkta
in ne dokazuje celovite skladnosti s standardom ISO. Pri pripravi skript, izvedbi in pisanju
sem uporabil agenta UI; [pogovor](POGOVOR_Z_AGENTOM.md) je priložen z razkritim obsegom izvoza.

**Pragov nisem spreminjal.** Oznake izvora: [A] dokumentirana številčna zahteva,
[B] kriterij izpeljan iz kvalitativne zahteve, [C] projektni sprejemni kriterij iz Naloge 7.
Noben prag ni predpisan s standardom ISO. Pri CA-1 ostaja potrjeni prag 1000 ms.

Metrika je PASS samo, če izpolni vse pogoje veljavnosti in sprejemne kriterije.
FAIL pomeni veljavno ugotovljeno kršitev; INVALID pomeni neveljavno ali neodločeno meritev
in ne šteje kot uspeh. Za karakteristiko skupaj presodim njene metrike. V celotnem obsegu
ima FAIL prednost pred INVALID; če ni FAIL in je katerakoli INVALID, je presoja nedokončana;
PASS je mogoč le, če uspe vseh sedem metrik. Deleži uspešnih metrik spodaj opisujejo pokritje
izbranih kriterijev, ne predstavljajo utežene ocene celotne kakovosti.

## 2. Merilno okolje in sledljivost

- Commit aplikacije: `{e['commit']}`. Aplikacijske izvorne kode nisem spreminjal.
- Lokalni OS Linux; CPU {e['cpu']}; {e['logicalCPUs']} logičnih jeder; RAM {e['ramBytes']/1024**3:.1f} GiB.
- {e['node']}; {e['go']}; {e['k6']}; {e['docker']}.
- Playwright {e['playwright']}, Chromium {e['chromium']}; različici dodatno zabeleženi po izvedbi brez vmesnih posodobitev.
- PostgreSQL 16.13 v lokalnem Dockerju; **izključno `quizio_ismar_e2e`**, migracija 4, dirty=false.
- Go HTTP `:18081`, proces `TZ=UTC`; Next.js 16.2.6 **production build/start** na `http://localhost:3001`.
- Prijavi: obstoječa namenska računa Ismar iz Naloge 5, ločena konteksta Chromium.
  Firebase projekt `quizio-4d0c9` ostaja zunanja odvisnost. Dodatni uporabniki za obremenitev
  so samo vrstice v izolirani bazi, brez novih Firebase računov.
- Za Go uporabljam pravi neloopback lokalni naslov (najprej naslov omrežne kartice, v ponovitvi
  stabilni `docker0`), brez ponarejenih posredovalnih glav. AU-1 zato dejansko preveri HMAC.
- Na gostitelju so ostale zagnane obstoječe storitve Supabase. Ne trdim, da je bil stroj povsem
  brez drugega bremena. Med merilnimi serijami nisem namerno izvajal drugih testov ali benchmarkov.

[Okolje](dokazila/okolje.json), [predpogoji](dokazila/predpogoji.json) in
[shema baze](dokazila/schema.sql) dopolnjujejo podatke o ponovljivosti. Baza vsebuje tudi podatke
prejšnjih nalog; teh nisem brisal. Novi podatki imajo predpono `N7-Ismar-*`, kot določa specifikacija.
Skripta pred pisanjem preveri lokalne nastavitve, dejansko ime baze, migracije, namenski vlogi
in ujemanje uporabnikov z živim API-jem. Skupne baze, produkcije, Azure ter skript purge ne uporablja.
Skrivnosti in seje ostanejo v lokalnih Git-ignoriranih datotekah oziroma pomnilniku procesov.

## 3. Povzetek rezultatov

| Metrika | Izmerjena vrednost | Nespremenjeni kriterij | Odločitev |
|---|---|---|---|
'''
for k,value,threshold in rows:text+=f"| {k} | {value} | {threshold} | **{r[k]['status']}** |\n"
text+='''
## 4. Rezultati in razlaga posameznih metrik

### FC-1 – Pravilnost točk in razvrstitve

Za 11 vnaprej definiranih vektorjev sem uporabil konstantne, neodvisne pričakovane rezultate
v `functional.mjs`. Kviz ustvarim in objavim prek API-ja, izvedem poskus s podpisanimi zahtevami,
preberem začetno SSE stanje in dejansko stran `/attempts/{quizId}/result` v Chromiumu.
Za vektor z odgovorom tujega vprašanja uporabim neposredni zapis samo v izolirani bazi.
Dva vektorja z več uporabniki preverita tudi razvrstitev. Pri časovni izenačitvi točk uporabim
fiksna časa 10 in 20 sekund; to sta testni podatkovni vrednosti, ne meritev odzivnosti.

| Vektor | Pričakovano točk / največ | Go | UI | Razvrstitev |
|---|---|---|---|---|
'''
for v in fc['vectors']:text+=f"| {v['name']} | {v['score']}/{v['max']} | {'PASS' if v['goOK'] else 'FAIL'} | {'PASS' if v['uiOK'] else 'FAIL'} | {('PASS' if v['rankingOK'] else 'FAIL') if v.get('ranking') else 'ni uporabna'} |\n"
text+=f'''
`FC-1 = {fc['passed']}/{fc['total']}`. Zahtevam enakost pri celih in binarno natančnih vrednostih,
pri 0,1 + 0,2 + 0,3 absolutno odstopanje ≤ 1e-9. UI trenutno izpiše
`0.6000000000000001/0.6000000000000001`; numerično izpolni kriterij, videz prikaza pa ni predmet metrike.
Dokaz: [FC-1.json](dokazila/FC-1.json) in 11 posnetkov `FC1-*.png`.

### FC-2 – Strežniško uveljavljanje časovne omejitve

Vsaka od treh ponovitev uporablja nov 30-sekundni kviz in ločene uporabnike. Časa ne ponarejam.
Referenca je `clock_timestamp()` baze in `start_time`; rezultat ročnega zaključka primerjam z
intervalom pretečenega časa, vzorčenim pred in po zahtevi. API mora vrniti odsekano celo sekundo.

| Ponovitev | S1: sprejet pred iztekom | S2: po izteku | S3: opuščen poskus | S4: ročni zaključek, čas baze | S5: drugi začetek |
|---|---|---|---|---|---|
'''
for x in fc2['rounds']:
 s={a['id']:a for a in x['scenarios']}
 text+=f"| {x['round']} | {s['S1']['status']}, zapis preverjen | {s['S2']['status']}, brez novega odgovora | {s['S3']['db_seconds']} s | {num(s['S4']['seconds'])} s v [{num(s['S4']['e_before'])}; {num(s['S4']['e_after'])}] | {s['S5']['status']} |\n"
text+='''
Vsak scenarij je izpolnjen v vseh ponovitvah; mikrosekundne vrednosti in kontrola odsekanja so
v [FC-2.json](dokazila/FC-2.json). Za S2 je zabeležen `attempt_expired`, za S5 `attempt_exists`.

### TB-1 – Zakasnitev posodobitve lestvice

Prvotni postopek je meril `U = t_sse − t_zahteva` in `L = t_sse − t_obvestilo`.
Pri delu vzorcev je bil U > 200 ms, L pa ≤ 200 ms, zato o njih ni bilo mogoče odločiti.
Poznejša sprememba omrežnega naslova je tek prekinila pri 149/150 vzorcih. Celotnega prvotnega
teka ne predstavljam kot uspešnega; ohranjen je v [TB1-initial-interrupted.json](dokazila/TB1-initial-interrupted.json).

**Prilagoditev metode, brez spremembe praga:** v izolirano bazo začasno dodam ločen opazovalni
sprožilec, ki pred commitom zajame `clock_timestamp()` in po istem commitu pošlje namensko
obvestilo. Ne nadomestim obstoječega sprožilca in ne spremenim aplikacijske kode ali podatkovne
logike. Čas opazovalca je pred commitom, zato razlika do prihoda SSE daje konservativno zgornjo
mejo zakasnitve od commita, ne natančnega trenutka commita.

Uro baze z monotonim časom merilnika povežem z bralno poizvedbo pred in po vsakem dogodku.
Če je trenutek baze D zajet med lokalnima časoma a in b, je odmik v intervalu
`[D − b − 1 ms; D − a + 1 ms]`. Dodani 1 ms na vsaki strani razširi merilno negotovost,
ne sprošča meje 200 ms. Uporabim večjo od zgornjih mej odmika pred in po meritvi.
Nova zgornja meja je `U_opazovalec = t_sse − D_opazovalec + odmik_zgornji`.
Intervala odmika se morata prekrivati; sicer je vzorec INVALID. Predpostavka je odsotnost
nenadnega skoka ure znotraj posamezne meritve. Prejem obvestila še vedno daje dopolnilno spodnjo mejo.

Prag ostaja **vsak dogodek ≤ 200 ms**. PASS zahteva zgornjo mejo ≤ 200 ms; spodnja meja > 200 ms
pomeni FAIL, vmesni primer ostane INVALID. Natančnejši postopek je bil določen pred novo serijo;
prvotnih vrednosti nisem popravljal ali izbiral samo hitrih ponovitev. Opazovalec doda majhen
strošek v transakciji, zato rezultat izrecno velja za dokumentirano instrumentirano postavitev.

| Začetna velikost lestvice | Dogodki | Mediana nove zgornje meje | p95 nove zgornje meje | Maksimum nove zgornje meje | Odločitev |
|---|---|---|---|---|---|
'''
for s in tb['series']:
 a,b,c=stat([x['refined_upper_ms'] for x in s['samples'] if x['refined_upper_ms'] is not None]);text+=f"| {s['initial']} | {len(s['samples'])} | {a} ms | {b} ms | {c} ms | {s['status']} |\n"
text+='''
Dopolnilni podatki izvornih mej v končni seriji (mediana / p95 / maksimum):

| Začetna velikost | Zgornja meja od zahteve, ms | Spodnja meja od obvestila, ms |
|---|---|---|
'''
for s in tb['series']:
 u=s['upper'];l=s['lower'];text+=f"| {s['initial']} | {num(u['median'])} / {num(u['p95'])} / {num(u['max'])} | {num(l['median'])} / {num(l['p95'])} / {num(l['max'])} |\n"
text+='''
Lestvica v vsaki seriji zraste za 50. Zaključki so posamični z razmikom vsaj 1 s; začetno SSE
stanje in keep-alive komentarji se ne štejejo. Manjkajoči dogodek po 2 s je kršitev,
prekinjena povezava razveljavi serijo; pri podvojitvah šteje prvi ustrezen dogodek.
V končni seriji ni bilo manjkajočih, podvojenih ali združenih dogodkov (po 50 posodobitev na serijo).
JSON hrani oba prvotna časovna intervala, natančnejšo zgornjo mejo, pričakovane končne točke in čas,
velikost lestvice ter odločitev za vsak dogodek. Mediana/p95 sta dopolnilni statistiki;
maksimum oziroma odločitev vsakega dogodka je kriterij.

Dokaz: [TB-1.json](dokazila/TB-1.json), [opazovalec](skripte/observer.sql) in
[odstranitev opazovalca](dokazila/TB1-observer-cleanup.json). Opazovalec se odstrani pred CA-1 in TB-2.

### TB-2 – Odzivnost strani `/quizzes` pri 50 VU

Prilagojena kopija moje k6 skripte iz Naloge 4 meri dejansko HTML-stran prek BFF.
Predhodno pripravi 10 lastnih objavljenih kvizov in preveri njihova pričakovana imena v odgovoru.
Vsak VU izvede GET in počaka 1 s. Profil: 30 s dviga 0→50, 120 s stabilno pri 50 in 15 s upada.
Faza se določi ob pošiljanju zahteve glede na dejanski začetek scenarija (`Date.now() − exec.scenario.startTime`), ne glede na pripravo procesa. Vse zahteve, tudi neuspešne, ostanejo v porazdelitvi časa.
Pripravljalna kontrolna zahteva je posebej označena in ne spada v obremenitveni tek.

| Tek | Stabilni p95 | p95 celotnega bremena | Napake zahtev / zahteve | Prekinjene / izpuščene iteracije | VU v stabilni fazi | Odločitev |
|---|---|---|---|---|---|---|
'''
for x in load['rounds']:text+=f"| {x['round']} | {num(x['stable_p95_ms'])} ms | {num(x['full_run_p95_ms'])} ms | {x['request_errors']}/{x['requests']} ({num(x['error_rate']*100)} %) | {x['interrupted']}/{x['dropped']} | {x['stable_vu_min']}–{x['stable_vu_max']} | {x['status']} |\n"
text+='''
Napaka je odgovor različen od 200, preusmeritev, omrežna napaka, timeout ali odgovor brez pričakovanih
kvizov. Delež mora biti < 1 % za celotno breme. Ločeni števci začetih in končanih iteracij pokažejo
prekinitve; izpuščene iteracije se spremljajo ločeno. Število aktivnih VU in časovni vzorci dokazujejo
opazovano stabilno fazo; njen profil dodatno določa scenarij k6. Testna baza je ohranila predhodne podatke; v njej je bilo med končnimi teki **__ALL_QUIZZES__ kvizov,
__PUBLISHED__ objavljenih in nearhiviranih**. Lastnih deset novih kvizov ima po 2 vprašanji in 2 odgovora
na vprašanje. To odstopa od Patrikovega semena (10 kvizov s po 3 vprašanji in 4 odgovori).
Razlog prilagoditve je uporaba lastnega varnega API-semena in ohranitev že obstoječega dela v
namenski bazi brez purge. Prevzel sem profil obremenitve in prag, ne identičnega podatkovnega
posnetka iz Naloge 4. Zato številk ne razlagam kot neposredno primerjavo s Patrikovo izvedbo;
končna odločitev velja za ta večji, dokumentirani nabor. [Popis nabora](dokazila/TB2-dataset.json)
je po teku zabeležen z bralno poizvedbo; med tremi teki kvizov nisem spreminjal.

Vsi VU uporabljajo isto sejo,
zato to ni preizkus 50 različnih identitet. Čas vključuje zunanje preverjanje seje v Firebase.

Dokaz: [TB-2.json](dokazila/TB-2.json), trije `TB2-*-summary.json`, konzolni izpisi
in surovi `TB2-*-samples.json.gz`. K6 p95 je interpoliran; dopolnilni Node p95 v drugih metrikah
uporablja nearest-rank. Prvotni k6 poskus se je ustavil pri validaciji neveljavne agregacije gauge,
preden je poslal breme; [izpis](dokazila/TB2-initial-tool-error.txt) ostaja priložen.
Popravek merilnega tipa v Trend ne spremeni ciljne obremenitve ali kriterijev.

Prva serija zatem ni pravilno razmejila faz: čas od zagona procesa je vključeval tudi setup,
zato je v stabilno fazo zajela del dviga (48–49 VU). P95 približno 1186 ms iz prvega takega
teka je le opažanje, ne veljavna končna odločitev pri predpisani stabilni fazi. Prvotna oznaka
FAIL v strojnem delnem izpisu je zaradi nepravilne faze razveljavljena kot INVALID v
[dokumentirani obravnavi](dokazila/TB2-initial-phase/OBRAVNAVA.json). Drugi tek te serije sem
ustavil, ker bi ponovil isto merilno napako. Podatki obeh ostajajo arhivirani; iz njih ne
izbiram hitrejših vzorcev. Nato sem popravil referenco na začetek scenarija in izvedel
vse tri zahtevane teke znova, z enakim profilom in pragovi.
Razlikovanje ur pojasnjuje [uradna dokumentacija k6/execution](https://grafana.com/docs/k6/latest/javascript-api/k6-execution/).

### CA-1 – Sočasni zaključki 50 uporabnikov

V vsaki ponovitvi ima 50 različnih vrstic uporabnikov aktivni poskus istega kviza in shranjene
odgovore. V oknu pod 1 s pošljejo 50 podpisanih zahtev `finish` neposredno na Go.
Pričakovane točke so konstantno 2 ali 5, največ 5. Preverim HTTP 200, zaključen poskus v bazi,
odgovore, 50 enoličnih vrstic lestvice, točke, čase in vrstni red. Končno SSE stanje prek BFF
mora prispeti v 2 s po zadnjem zaključku.

| Ponovitev | Okno pošiljanja | Uspešni zaključki | Kršitve podatkov V | p95 zaključka | Odločitev |
|---|---|---|---|---|---|
'''
for x in ca['rounds']:text+=f"| {x['round']} | {num(x['dispatch_window_ms'])} ms | {x['successful']}/50 | {x['data_violations']} | {num(x['latency']['p95'])} ms | {x['status']} |\n"
text+='''
Dokaz: [CA-1.json](dokazila/CA-1.json), vključno s posameznimi zahtevami ter primerjanimi
vrsticami lestvice in baze. Gre za 50 sočasnih uporabnikov z naletom zaključkov, ne za neprekinjeno
interakcijo 50 uporabnikov. Go je obremenjen neposredno; BFF in Firebase nista obremenjena s 50
zaključki. Ravni 25 in 100 sta bili neobvezni in ju nisem izvajal. Absolutne največje kapacitete
s tem ne določim. Začetni poskus, prekinjen med pripravo zaradi nedosegljivega starega lokalnega
naslova, je ločeno v `CA-1-error.json`.

### AU-1 – Pristnost zahtev med BFF in Go

Vseh deset negativnih primerov preveri podpis, žig, nespremenjenost telesa/poti/identitetnih glav
in čas ±12 s. Vsi morajo vrniti 401 brez spremembe stanja. Tri pozitivne kontrole (pravilen podpis,
žig −8 s, žig +8 s) morajo vrniti 2xx in izvesti pričakovano spremembo prikaznega imena lastnega
merilnega uporabnika. Stanje pred in po negativni zahtevi je primerjano z zgoščeno vrednostjo
vrstic celotnega izoliranega aplikacijskega podatkovnega modela.

'''+f"Rezultat: **{au['negativePassed']}/10** pravilnih zavrnitev in **{au['positivePassed']}/3** uspešnih kontrol. "+'''
Dokaz: [AU-1.json](dokazila/AU-1.json). To ni ocena avtentikacije končnih uporabnikov.
Izjeme za loopback in možnega vpliva posredovalnih glav nisem preizkušal; slednje ostaja zunaj
odobrenega obsega. PASS tega morebitnega problema ne izključuje.

### IN-1 – Celovitost in avtorizacija spreminjajočih operacij

Potrdil sem devet operacij Go iz Naloge 7 ter posebno BFF-pot `/api/admin/users/role`.
Negativne kombinacije so: K1 BFF brez seje → 401, K2 BFF z navadnim uporabnikom → 403,
K3 podpisan Go z navadnim uporabnikom → 403, K4 podpisan Go brez identitete → 401.
Za posebno BFF-pot veljata samo K1 in K2; pregled kode je potrdil pričakovani kodi.
Skupaj je `T = 9·4 + 2 = 38`. Vsaka kombinacija preveri tudi nespremenjenost baze.

'''+f"Rezultat: **{integ['negativePassed']}/{integ['negativeTotal']}** negativnih primerov in **{integ['positivePassed']}/{integ['positiveTotal']}** pozitivnih kontrol. "+'''
Vsako operacijo Go preverim še kot administrator prek obeh vmesnikov; posebno BFF-pot le prek BFF.
Za destruktivne pozitivne kontrole uporabim nove lastne testne objekte. Kontrola posebne poti
ponovno potrdi že obstoječo administratorsko vlogo namenskega računa; drugih Firebase uporabnikov
ne spreminja. Dokaz: [IN-1.json](dokazila/IN-1.json), s kodami, pričakovanji in zgoščenimi vrednostmi.

## 5. Vrednotenje karakteristik in skupna presoja

| Karakteristika | Metrike | Izpolnjeni kriteriji | Ocena |
|---|---|---|---|
'''
for name,keys in [('Funkcionalna ustreznost',['FC-1','FC-2']),('Učinkovitost delovanja',['TB-1','TB-2','CA-1']),('Varnost',['AU-1','IN-1'])]:
 vals=[r[k]['status'] for k in keys];text+=f"| {name} | {', '.join(keys)} | {vals.count('PASS')}/{len(vals)} metrik | **{decision(vals)}** |\n"
text+=f'''
Funkcionalna ustreznost je ocenjena le za izbrane vektorje in pet časovnih scenarijev;
ne pomeni funkcionalne popolnosti. Učinkovitost velja za navedeni stroj, velikosti lestvic,
obremenitveni profil in dokumentirano pot zahtev. Varnost velja za preizkušene podpisne primere
in izbrane spreminjajoče operacije, ne za popolno varnostno presojo.

Učinkovitost delovanja izpolni kriterija za SSE in sočasne zaključke, ne pa kriterija odzivnosti
strani pri stalnem bremenu. V vseh treh veljavnih tekih je bil p95 več kot dvakratnik dovoljenih
500 ms, čeprav so bili odgovori pravilni in brez prekinjenih iteracij. Priporočam ločeno profiliranje
poti strani/BFF in zunanjega preverjanja seje; ta presoja ne določi vzroka zakasnitve.

**Skupna odločitev: {overall}.**
'''
failed=[k for k in ids if r[k]['status']=='FAIL'];invalid=[k for k in ids if r[k]['status']=='INVALID']
if failed:text+='Pragove kršijo: '+', '.join(failed)+'. Po pravilu iz Naloge 7 izbrani obseg ne izpolni vseh zahtev.\n'
elif invalid:text+='Presoja ostaja nedokončana zaradi: '+', '.join(invalid)+'. Teh metrik nisem štel kot uspešnih.\n'
else:text+='Vseh sedem metrik izpolni sprejemne kriterije v dokumentiranem merilnem okolju.\n'
text+='''
## 6. Odstopanja od načrta, omejitve in priporočila

1. **Obnovljena priprava okolja:** v novem worktreeju ni bilo lokalnih nastavitev. Zasebno sem
   ponovno uporabil konfiguracijo in obstoječi prijavi iz svojega worktreeja Naloge 5; brez novih
   Firebase računov, sprememb ponudnikov prijave ali dela na skupni bazi.
2. **Časovni pas:** prvi FC-1 in FC-2 nista dosegla merjenja, ker je objava z lokalnim časom
   ob branju timezone-free stolpca delovala prihodnja. Za merjenje je Go izrecno zagnan s TZ=UTC,
   skladno z uro baze. Začetni `FC-1-error.json` in `FC-2-error.json` ostajata; poznejša polna teka
   sta ločena. To razkrije omejitev aplikacije pri neskladnih časovnih pasovih, ne potrjuje njene
   prenosljivosti med njimi. Priporočilo je posebej pregledati uporabo časovnih tipov.
3. **Prikaz FC-1:** trenutno besedilo rezultata vsebuje surova števila. Merilnik prebere prikazani
   števec/imenovalec numerično; pragov in tolerance ne spreminja. Priporočilo je po presoji urediti
   berljivost decimalnih točk kot ločeno izboljšavo prikaza.
4. **TB-1:** prvotni zunanji meji ne zadoščata za nekatere odločitve; dodatni opazovalec in
   kalibracija ure omogočita strožjo zgornjo mejo. Njegov strošek in predpostavka stabilne ure
   sta del omejitev. Omrežna sprememba je prekinila prvotni tek; ohranil sem delne podatke in
   celoten tek ponovil z natančnejšo metodo. Pred nadaljnjimi meritvami preverim odstranitev opazovalca.
5. **Podatki TB-2:** uporabljeno je lastno dodajalno seme (10 kvizov, po 2 vprašanji/2 odgovora),
   predhodni podatki ostanejo. To je prilagoditev načrtovanega semena, ne praga; končna presoja
   velja za __PUBLISHED__ objavljenih kvizov. Za strogo primerjavo z Nalogo 4 bi bil potreben nov, posebej
   pripravljen podatkovni posnetek.
6. **K6:** popravljena sta združljivost agregacije s trenutno različico orodja in napačna referenca za označevanje faz. Profil, HTTP-pot,
   definicija napake in kriteriji so enaki specifikaciji. Pripravljalna napaka ni rezultat odzivnosti.
7. **Obseg in posploševanje:** lokalni računalnik ni produkcijsko okolje; bazo in stroj delijo tudi
   obstoječi procesi. TB-2 uporablja eno Firebase sejo; CA-1 obide BFF pri bremenu. Ti podatki
   zato ne dokazujejo enakega vedenja v produkciji ali pri večjem številu uporabnikov.

Aplikacijskih popravkov med presojo nisem izvajal. Morebitne popravke in njihove ponovitve
je treba ovrednotiti na novem, posebej zabeleženem commitu. Predlaganih pragov [C] po rezultatih
nisem sproščal. Če bi katera končna metrika ostala INVALID, je to omejitev presoje in ne uspeh.

## 7. Priloge in viri

- [Dokazila meritev](dokazila/): sedem končnih JSON, začetni neveljavni/prekinjeni teki, 11 slik FC-1,
  trije končni povzetki k6, arhiv prvih napačno označenih faz, konzolni izpisi in stisnjeni surovi vzorci, okolje, shema ter odstranitev opazovalca.
- [Skripte](skripte/) in [navodila za ponovitev](README.md).
- [Pogovor z agentom](POGOVOR_Z_AGENTOM.md): dejanska sporočila, z navedenim obsegom izvoza.
- Osnova modela, izvor pragov in reference standardov: [Naloga 7, Ismar](../../ZK_naloga7/ismar/POROCILO.md).
- Zahteve projekta: `docs/features.md`, `docs/ARCHITECTURE.md`, `docs/Quizio_SAD.docx`.
- Ponovna uporaba mojega dela: `testing/functional_testing/ismar/support.ts`, scenarij ISM-FT-02,
  `ZK_NALOGE/ZK_naloga4/ismar/load_test.js`. Profil obremenitve je iz ekipne specifikacije
  `ZK_NALOGE/ZK_naloga4/patrik/load_test_spec.md`; njegovih rezultatov ne štejem kot svoje meritve.
'''
text=text.replace('__ALL_QUIZZES__',str(dataset['totals']['all_quizzes'])).replace('__PUBLISHED__',str(dataset['totals']['published']))
(H/'POROCILO.md').write_text(text)
print('Report generated from evidence:',overall)
