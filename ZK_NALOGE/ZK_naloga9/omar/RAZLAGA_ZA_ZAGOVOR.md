# Quizio – Razlaga za zagovor

**Omar Ždralović**

## Osnove

**Notranja kakovost** je to, kar lahko razberemo iz zgradbe kode. Primeri so velikost funkcije, število njenih odločitev in odvisnosti od drugih tipov. **Statična analiza** prebere izvorno kodo brez izvajanja aplikacije. Razčlenjevalnik kodo pretvori v sintaktično drevo (AST). Različna vozlišča predstavljajo funkcije, veje, klice ali tipe. Analizator lahko ta vozlišča prešteje in poveže s položaji v datoteki. **Dinamična analiza** opazuje sistem med izvajanjem. Na primer, Playwright odpre kviz in preveri rezultat, obremenitveni test pa izmeri odzivni čas dejanskih zahtev.

**GQM** poveže cilj, vprašanja in metrike. Pri Quizio je cilj z vidika razvijalca preveriti sledljivost osmih osnovnih sklopov in določiti področja za podrobnejši pregled. Nato vprašam, koliko sklopov ima sled, kako velik in razvejan je analizirani del kode, koliko drugih tipov nastopa ter kako široka je množica neposrednih klicev. Vsako vprašanje ima določeno metriko, mersko enoto in način izračuna.

V Nalogi 7 sem izbral funkcionalno ustreznost, zanesljivost in učinkovitost delovanja. Za produktne metrike sem izbral funkcionalno ustreznost, natančneje funkcionalno popolnost. Uporabil sem obstoječi M01, ki preverja sledi implementacije in testnega primera. M05 zahteva izvedbo obnovitve, M07 pa merjenje obremenitve, zato sta zunaj tega statičnega pregleda. Vzdrževalnost bi se dobro povezala s produktnimi metrikami, vendar v mojem dejanskem modelu Naloge 7 ni bila izbrana.

## Metrike in kratki primeri

### M01 – sledi funkcionalnosti

```ts
// Ponazoritev ene sledi v implementaciji
export function finishAttempt(id: number) {
  return saveResult(id);
}

// Ponazoritev sledi v testu
test("zaključi poskus in pokaže rezultat", async () => {
  await expectResultAfterFinish();
});
```

Tak par lahko prispeva en sklop od osmih, če dejansko ustreza opredeljeni zahtevi. Dva testa istega sklopa pomenita še vedno en sklop. Če je potrjenih sedem sklopov, je rezultat `100 × 7 / 8 = 87,5 %`.

### LOC in SLOC – dve meri obsega

```ts
// Pozdrav uporabniku

function pozdrav() {
  return "Živjo"; // komentar ob kodi
}
```

LOC je 5, ker štejem vseh pet fizičnih vrstic. SLOC je 3, ker imajo le zadnje tri vrstice žetone kode. Zaključni oklepaj je žeton, zato njegova vrstica šteje. Komentar v isti vrstici kot `return` vrstice ne odšteje. En izraz na več vrsticah lahko prispeva več SLOC.

### CC – ciklomatična kompleksnost

```go
func dovoljeno(prijavljen, aktiven bool) bool {
    if prijavljen && aktiven {
        return true
    }
    return false
}
```

Gocyclo začne pri 1, doda 1 za `if` in 1 za `&&`. Rezultat je **3**. CC opisuje število neodvisnih poti po abstrakciji toka. Pri pregledu pomaga poiskati pomembne odločitve in različne izide. Natančno število potrebnih testov je odvisno tudi od izvedljivosti poti in cilja pokritosti.

```ts
function ime(x?: { name: string }) {
  return x?.name ?? "-";
}
```

ESLint v klasičnem načinu doda 1 za `?.` in 1 za `??`, zato je tudi tu CC **3**. Go v zunanji funkciji vidi veje v gnezdenem anonimnem telesu, ESLint pa CC notranje funkcije računa samostojno. Zato pri primerjavi vedno navedem jezik in pravilo.

### WMC, CBO in RFC – primer na razredu TypeScript

```ts
class Skladisce {
  shrani() {}
}

class Rezultat {
  private shramba = new Skladisce();

  oddaj(veljavno: boolean) {
    if (veljavno) this.shrani();
  }

  shrani() {
    this.shramba.shrani();
    this.shramba.shrani();
  }
}
```

- **WMC**, utežene metode razreda, je **3**. `oddaj` ima CC 2 in `shrani` 1. Inicializator polja in implicitni konstruktor sta zunaj WMC tega merilnika.
- **CBO**, povezanost z drugimi objektnimi tipi, je **1**. Dostop do metode `Skladisce.shrani` poveže razred `Rezultat` z enim zunanjim lastnikom. Dva klica istega zunanjega tipa štejeta enkrat.
- **RFC**, množica odziva razreda, je **3**. Množica obsega `Rezultat.oddaj`, `Rezultat.shrani` in `Skladisce.shrani`. Interni klic metode ostane en član množice, enako velja za ponovljena zunanja klica.

### Enake ideje na tipu Go

```go
type Store struct{}

func (s *Store) Save() {}

type Result struct {
    Store *Store
}

func (r *Result) Submit(valid bool) {
    if valid {
        r.Store.Save()
        r.Store.Save()
    }
}
```

Za `Result` je WMC **2**, ker ima eno metodo z enim pogojem. Strukturni CBO je **1** zaradi polja s tipom `Store`. Prilagojeni RFC je **2**, ker je unija lastne metode `Submit` in zunanje metode `Save`. Pri Go se istoimenski sprejemnik tipa in kazalec nanj obravnavata kot isti tip. Go omogoča kompozicijo, zato tipov s sprejemniškimi metodami v tabeli ne imenujem razredi.

## Meje, orodja in dejanski rezultati

Pragovi so uporabni za odločanje, kaj najprej pregledati. Pri tej nalogi sem uporabil začasne razrede CC 1–10, 11–20, 21–50 in 51+. Izvirajo iz priročnika Renesas. Vrsto metrike, programski jezik, orodje in obravnavo vej pri prenosu praga vedno preverim. Ocena SLOC in CK ostane »ni mogoče zanesljivo razvrstiti«. [Merila v poročilu](POROCILO.md#11-meje-in-tveganje)

Go CC je izračunal gocyclo, CC TypeScripta je izračunalo pravilo ESLint z razčlenjevalnikom TypeScript. Položaje žetonov in tipe posredujeta Go scanner in preverjevalnika tipov Go ter TypeScript. Merilni skripti shranita izvorne meritve v JSON, nato nastanejo CSV in grafi. Meril sem sledeni produkcijski Go, TS ter TSX. Sledi testov sem pregledal posebej za M01.

| Podatek za pomnjenje | Rezultat |
|---|---|
| Različica | Začetek commita `1180c34`. |
| Obseg | 150 datotek, 791 funkcij in metod, 13.794 SLOC. |
| Objektne enote | En razred TS in šest tipov Go s sprejemniškimi metodami. |
| Funkcionalna popolnost | Osem sklopov od osmih s sledjo implementacije in testa, M01 = 100 %. |
| Izstopajoči CC | `UpdateAttemptStatus` in `UpdateQuestion` 21, `POST` za generiranje vprašanj 27. |
| Najvišje vrednosti Go CK | `quizzes.Handler` ima WMC 123, CBO 10, RFC 86. |
| Edini razred TS | `ServerFetchError` ima WMC 1, CBO 1 in RFC 2. |

## Govor za približno pet minut

Pri tej nalogi sem na projektu Quizio preveril, kaj lahko o notranji kakovosti izvem že iz izvorne kode. Quizio ima spletni vmesnik in BFF v TypeScriptu ter API v Go. Uporabnik se prijavi, rešuje kviz, shrani odgovore in na koncu vidi rezultat oziroma lestvico. V Nalogi 7 sem izbral več karakteristik kakovosti. Tokrat sem izbral funkcionalno ustreznost in njeno podkarakteristiko funkcionalno popolnost, ker lahko pri njej sledim povezavi med zahtevami, implementacijo in testnimi primeri.

Z metodo GQM sem najprej določil cilj in zorni kot razvijalca. Nato sem oblikoval pet vprašanj. Prvo preveri, koliko od osmih sklopov ima sled do kode in testa. Ostala se osredotočajo na obseg kode, kompleksnost funkcij in metod, povezanost ter možne neposredne klice. K temu sem vezal obstoječo metriko M01. Z ostalimi metrikami sem si pomagal določiti, kje bi bil podrobnejši pregled najkoristnejši.

Potrdil sem sledi za vseh osem sklopov, zato je M01 100 odstotkov in je po kriteriju Naloge 7 rezultat ustrezen. Konkretni primer je shranjevanje odgovora. V Go implementaciji najdemo klic za shranjevanje odgovora, v obstoječem testu pa preverjanje, da je po osvežitvi odgovor še vedno prisoten. Naloga preverja, da sta ti sledi prisotni. Za sklep o uspešnem izvajanju bi moral izvesti test in preveriti dejanski rezultat.

Pri štetju sem ločil LOC in SLOC. LOC šteje vse fizične vrstice. SLOC šteje vrstice, ki imajo žeton kode. Izmeril sem 13.794 SLOC v 150 datotekah. Našel sem 791 funkcij in metod, vključno z anonimnimi funkcijami. Pri TypeScriptu je najobsežnejši skrbniški obrazec. Že njegov velik obseg kaže, da bi pri spremembah potreboval dobro razdeljen pregled.

CC pove, koliko neodvisnih poti ima funkcija po pravilu analizatorja. Uporabil sem gocyclo za Go in ESLint za TypeScript. Pri preprostem pogoju `if a && b` začne gocyclo z ena, prišteje pogoj in logični operator, zato dobim tri. V Quizio največ izstopajo `UpdateAttemptStatus` in `UpdateQuestion`, oba z 21, ter strežniški klic za generiranje vprašanj s 27. Pri prvi funkciji so razlogi validacija, preverjanje izteka časa, zanki in obravnava napak pri shranjevanju. Začasne meje temeljijo na strokovnem priročniku. Pred uporabo kot merilo predmeta jih je treba primerjati z gradivom predavanj.

Na ravni razreda ali tipa s sprejemnikom sem izmeril še WMC, CBO in RFC. WMC sešteje kompleksnost metod. CBO pokaže različne povezane tipe. RFC šteje lastne metode in razrešene neposredne klice. V TypeScriptu sem našel en dejanski razred, `ServerFetchError`. Go uporablja tipe in metode brez razredne hierarhije, zato sem izvedel dokumentirano prilagoditev na šestih tipih, ki imajo sprejemniške metode. Najbolj izstopa `quizzes.Handler`, ki skrbi za več poti pri upravljanju kvizov in za lestvico. Pri nadaljnjih spremembah bi podrobneje preveril povezavo med obdelavo zahtev, bazo in osveževanjem lestvice.

Za konec lahko pokažem, kako se zajem ponovi in kako se iz istega JSON spremeni razvrstitev. Meritve so uporabne kot podlaga za pregled, testiranje in razpravo o kakovosti. Na tem projektu so pokazale, da je vseh osem izbranih sklopov sledljivih in da se več pozornosti splača nameniti trem izstopajočim funkcijam, ki združujejo več odločitev in odgovornosti.

## Možna vprašanja in odgovori

| # | Vprašanje | Odgovor |
|---:|---|---|
| 1 | Kaj je notranja kakovost kode? | Lastnosti zgradbe programske kode, na primer velikost, kompleksnost in odvisnosti. |
| 2 | Kaj pomeni statična analiza? | Pregled kode ali njene predstavitve, na primer AST, brez zagona aplikacije. |
| 3 | Kako se od nje razlikuje dinamična analiza? | Pri dinamični izvedem aplikacijo in opazujem izide, napake, čase ali porabo virov. |
| 4 | Kaj pomeni GQM? | Goal–Question–Metric, povezava med ciljem, vprašanji in merljivimi odgovori. |
| 5 | Kateri štirje elementi tvorijo cilj pri tvoji nalogi? | Namen, težava, predmet in zorni kot. |
| 6 | Zakaj funkcionalna ustreznost? | Je v mojem modelu Naloge 7. Funkcionalna popolnost omogoča statični pregled sledi. |
| 7 | Zakaj nimaš vzdrževalnosti kot glavne karakteristike? | Model Naloge 7 je omejen na funkcionalno ustreznost, zanesljivost in učinkovitost delovanja. |
| 8 | Kaj pomeni M01 = 100 %? | Vsak od osmih sklopov ima preverljive sledi do implementacije in testnih primerov. |
| 9 | Ali M01 pomeni, da vsi testi uspejo? | Uspeh testa ugotovim z izvedbo. M01 v tem pregledu meri prisotnost dogovorjenih sledi. |
| 10 | Kaj bi pomenil en manjkajoč sklop? | Rezultat 87,5 % in razred delno ustrezno po kriterijih Naloge 7. |
| 11 | Zakaj nisi vključil M05 in M07? | Merita obnovitev in obremenitev ob zagonu sistema. Ostajata del modela kakovosti. |
| 12 | Kakšna je razlika med LOC in SLOC? | LOC šteje fizične vrstice, SLOC šteje neprazne vrstice, ki vsebujejo nekomentarski žeton. |
| 13 | Kako obravnavaš vrstico s kodo in komentarjem? | Za SLOC šteje, ker ima žeton kode. |
| 14 | Kaj pomeni CC 1? | Ena osnovna pot po pravilih izbranega analizatorja in noben dodatek za veje. |
| 15 | Zakaj je `if a && b` CC 3? | Osnovna 1, dodatka sta `if` in kratkostični `&&`. |
| 16 | Zakaj imata Go in TS različne vrednosti CC? | Definiciji prištejeta različne jezikovne konstrukte in različno obravnavata gnezdene funkcije. |
| 17 | Je WMC le število metod? | V tem merilniku je vsota CC metod. Z enotno utežjo bi WMC pomenil število metod. |
| 18 | Kaj meri CBO? | V TS šteje različne zunanje lastnike uporabljenih članov, v Go različne imenovane tipe v strukturi in podpisih. |
| 19 | Ali se isti klic v RFC šteje večkrat? | Vsak razrešeni cilj v uniji šteje samo enkrat. |
| 20 | Ali RFC sledi klicem, ki jih pokliče že klicana metoda? | Merilnik upošteva prvi nivo klicev. Tranzitivne poti so zunaj izbrane različice. |
| 21 | Zakaj React komponente niso obravnavane kot razredi? | V analizirani kodi so funkcije. Njihovo razvejanost in velikost izmerim s CC in SLOC. |
| 22 | Kako si obravnaval Go? | Metode združim po imenovanem tipu sprejemnika in zabeležim prilagojeno definicijo CK. |
| 23 | Zakaj toliko enot nima razreda tveganja po SLOC ali CK? | Za uporabljene definicije in populacije nimam primerljivih mej. Primerjam izmerjene vrednosti znotraj njihove skupine. |
| 24 | Kaj konkretno bi pregledal najprej? | Preverjanje veljavnosti in izteka poskusa, veje v transakciji urejanja vprašanja in izide klica Gemini. |
| 25 | Ali visoka vrednost pomeni napako? | Je signal, da podrobneje pogledam odločanje, odvisnosti ali testne scenarije. Napako ugotovim ločeno. |
| 26 | Zakaj ne sešteješ SLOC funkcij za projektno statistiko? | Območja zunanjih in notranjih funkcij se prekrivajo. Uporabim SLOC datotek. |
| 27 | Kako pokažeš, da so podatki ponovljivi? | Pokažem commit in različice, ponovno zaženem zajem in obdelavo ter primerjam ključne vrstice CSV. |
| 28 | Kaj ostaja za oddajo odprto? | Uskladitev mej s predavanji in potrditev, da izvajalec sprejema prilagoditev CK za Go. |

## Prikaz ponovitve na zagovoru

1. Odpri koren repozitorija, pokaži `git rev-parse HEAD` in primerjaj z [okolje.json](rezultati/surovi_rezultati/okolje.json).
2. Zaženi `izmeri.mjs` in `obdelaj.mjs` po [navodilih README](README.md#ukazi-iz-korena-repozitorija).
3. Odpri [metrike metod](rezultati/metrike_metod.csv), poišči vrstico `UpdateAttemptStatus` in pokaži ustrezno [izvorno funkcijo](../../../../backend/internal/httpapi/attempts/update_attempt_status.go#L26). V kodi pokaži pogoj za konec poskusa, zanko in preverjanje odgovora.
4. Odpri [matriko M01](rezultati/sledljivost_m01.csv) in za en sklop pokaži dokazno kodo ter testni primer.
5. Kopiraj `meje.json`, v kopiji spremeni mejo, zaženi samo obdelavo z argumentom kopije in pokaži, da surovi CC ostane enak, razvrstitev pa se spremeni. Z zagonom obdelave s privzeto konfiguracijo obnovi poročane rezultate.
