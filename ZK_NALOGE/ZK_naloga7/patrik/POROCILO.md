# Naloga 7 – Načrt presoje kakovosti po ISO/IEC 25040 (Quizio)

## 1. Model kakovosti

Model temelji na ISO/IEC 25010:2023. Izbrane so tri karakteristike. Metrike so, kjer je mogoče, povzete po ISO/IEC 25023.

| Karakteristika | Podkarakteristike | Utemeljitev |
|---|---|---|
| **Funkcionalna ustreznost** | popolnost, pravilnost, primernost | Namen platforme je pravilno točkovanje, časovnik in razvrstitev. Napačen rezultat neposredno oškoduje uporabnika. |
| **Varnost** | zaupnost, celovitost, avtentičnost, odpornost | Sistem ločuje vlogi admin in igralec. Ponarejanje zahtev ali spreminjanje kviza uniči namen sistema. Štiri od osmih NFR (NFR‑01–04) so varnostne. |
| **Vzdrževalnost** | modularnost, ponovna uporabnost, analizabilnost, spremenljivost, preizkusljivost | Projekt razvijajo trije razvijalci v iteracijah s CI. Kakovost kode določa ceno vsake spremembe, karakteristika pa je v celoti merljiva avtomatsko. |

**Kriterij odločanja**
- Vsaka metrika dobi oceno ✅ sprejemljivo, ⚠️ pogojno ali ❌ nesprejemljivo.
- Karakteristika je sprejemljiva, če nima nobene ❌ in ima največ eno ⚠️.
- Pri varnosti katera koli ❌ v B1–B3 pomeni, da je karakteristika nesprejemljiva.
- Izdelek je sprejemljiv, če so sprejemljive vse tri karakteristike.

**Okolje meritev**
- Statične meritve in Go testi: CI ali `docker run golang:1.26` (Go lokalno ni nameščen).
- E2E meritve: `docker compose up`, baza napolnjena z `npm run seed`, testni računi v `testing/.env`, Playwright Chromium.
- Iz meritev kode so izločene generirana koda (`db/sqlc`, `components/ui`) in namerno pokvarjene datoteke `*-faulty.go` iz naloge 2.

---

## 2. Funkcionalna ustreznost

### A1 – Popolnost: testna pokritost funkcionalnosti
| | |
|---|---|
| **Metrika** | Delež funkcionalnosti iz `docs/features.md` (25), za katere test ali ročno preverjanje potrdi, da so implementirane |
| **Meje** | ✅ vse jedrne funkcionalnosti in ≥ 95 % vseh · ⚠️ 85–95 % · ❌ < 85 % ali manjka jedrna funkcionalnost |
| **Merjenje** | Sledljivostna matrika funkcionalnost → Playwright ali Go test; za funkcionalnosti brez testa ročni korak z zaslonsko sliko |
| **Veljavnost** | Meri, v kolikšni meri sistem pokriva specificirane funkcionalnosti (ISO/IEC 25023 FCp‑1‑G). `features.md` je v projektu avtoritativna specifikacija. |
| **Izvedljivost** | Da. Seznam je zaključen, večina funkcionalnosti ima test, ostale (AI generiranje, slikovna vprašanja) preverimo ročno. |
| **Osnova meje** | Jedrne funkcionalnosti (reševanje, časovnik, samodejna oddaja, lestvica, objava) so pogoj za namen izdelka. Pri ostalih dopustimo eno manjkajočo. |

### A2 – Pravilnost: delež pravilno delujočih funkcionalnosti
| | |
|---|---|
| **Metrika** | Delež preverjenih funkcionalnosti brez neuspelega testa in brez odprte napake v Jira (KAN) |
| **Meje** | ✅ vse jedrne in ≥ 95 % vseh · ⚠️ 85–95 % · ❌ katera koli nepravilna jedrna funkcionalnost |
| **Merjenje** | `npm run functional_tests` ter zbirki `ismar/` in `omar/`; `go test -skip Faulty ./...`; izvoz odprtih napak iz Jira |
| **Veljavnost** | Pravilnost je lastnost funkcionalnosti, zato štejemo funkcionalnosti in ne testov (ISO/IEC 25023 FCr‑1‑G). Surov delež uspelih testov bi bil odvisen od tega, koliko testov ima posamezna funkcionalnost. |
| **Izvedljivost** | Da. `*Faulty` testi so izločeni, ker namerno padajo. Neuspehi v `ismar/errors.spec.ts` se štejejo kot znane napake. |
| **Osnova meje** | V preverjevalnem kontekstu napaka v jedrni funkcionalnosti (npr. točkovanje, časovnik) ni sprejemljiva. |

### A3 – Primernost: dosegljivost uporabniških ciljev
| | |
|---|---|
| **Metrika** | Delež uporabniških ciljev, ki jih je mogoče doseči brez obvoda (ročni URL, poseg v bazo) |
| **Cilji** | U1 admin ustvari in objavi kviz · U2 igralec reši kviz v času · U3 igralec vidi rezultat in uvrstitev · U4 igralec pregleda zgodovino · U5 admin pregleda rezultate igralca · U6 igralec nastavi jezik, temo in ime |
| **Meje** | ✅ 100 % · ⚠️ en cilj le z obvodom · ❌ en cilj nedosegljiv |
| **Merjenje** | E2E scenariji ISM‑FT‑01/02, TC‑02, OMR‑FT‑03, TC‑03, TC‑01; U5 ročno |
| **Veljavnost** | Meri, ali funkcionalnosti omogočajo doseganje ciljev uporabnikov, kar je definicija primernosti (ISO/IEC 25023 FAp‑1‑G). |
| **Izvedljivost** | Da. Pet ciljev ima teste, en se preveri ročno. |
| **Osnova meje** | Cilji izhajajo iz vlog v `features.md` in so razlog za obstoj sistema. |

---

## 3. Varnost

### B1 – Zaupnost: zaščita vstopnih točk brez seje
| | |
|---|---|
| **Metrika** | Delež zaščitenih strani in BFF poti, ki anonimnemu obiskovalcu vrnejo 401/403 ali ga preusmerijo na `/login` |
| **Populacija** | 13 strani (`/admin/**` 7, `/dashboard`, `/attempts/[id]`, `/attempts/[id]/result`, `/quizzes`, `/quizzes/[id]`, `/quizzes/[id]/leaderboard`); 5 BFF poti (`api/proxy`, `leaderboard/stream`, `api/upload`, `api/ai/generate-questions`, `api/admin/users/role`) |
| **Meje** | ✅ 100 % · ❌ < 100 % |
| **Merjenje** | Playwright s praznim `storageState`: končni URL in odsotnost podatkov za strani, statusna koda za API |
| **Veljavnost** | Meri, ali so podatki dostopni le pooblaščenim (ISO/IEC 25023 SCo‑1‑G). |
| **Izvedljivost** | Da. Ker `proxy.ts` ščiti le `/quizzes/*`, je treba preveriti vsako stran posebej. |
| **Osnova meje** | OWASP Top 10 A01 in ASVS V4.1 (privzeta zavrnitev). Nadzor dostopa ne dopušča izjem. |

### B2 – Celovitost: zavrnitev administratorskih operacij navadnemu uporabniku
| | |
|---|---|
| **Metrika** | Delež administratorskih operacij, ki jih sistem navadnemu uporabniku zavrne (403), ločeno na sloju BFF in na Go API |
| **Populacija** | 13 operacij: ustvarjanje, branje celotnega kviza, urejanje, brisanje, objava in arhiviranje kviza; dodajanje, urejanje in brisanje vprašanj; sprememba vloge; AI generiranje; pregled vseh poskusov in poskusa posameznega igralca |
| **Meje** | ✅ 100 % na obeh slojih · ⚠️ 100 % na BFF, < 100 % na API · ❌ < 100 % na BFF |
| **Merjenje** | Razširitev OMR‑FT‑01 na vseh 13 operacij in SQL preverba, da se podatki niso spremenili; za Go API test s `httptest` in `sqlmock` |
| **Veljavnost** | Meri preprečevanje nepooblaščenega spreminjanja podatkov. |
| **Izvedljivost** | Da. Populacija je izpeljana iz `routes.go` in `adminRules`. Odprto: `POST api/upload` preverja le sejo, ne vloge; ali spada v populacijo, je vprašanje zahteve. |
| **Osnova meje** | NFR‑02 zahteva zaščito na sloju BFF, zato ❌. Obramba v globino (ASVS V4.2) je dobra praksa, zato njena odsotnost da ⚠️. |

### B3 – Avtentičnost: zavrnitev nepristnih zahtev na Go API
| | |
|---|---|
| **Metrika** | Delež nepristnih zahtev, ki jih Go API zavrne (401): brez podpisa, brez časovnega žiga, napačen ključ, neveljaven podpis, časovni žig ±11 s, spremenjena pot, telo, identitetne glave ali HTTP metoda |
| **Meje** | ✅ 100 % · ❌ < 100 % |
| **Merjenje** | Go test nad `IntegrityMiddleware` (`httptest`, brez baze) in `curl` na lokalni API |
| **Veljavnost** | Meri, ali API dokaže, da zahteva in identitetne glave res prihajajo od BFF (NFR‑03). |
| **Izvedljivost** | Da. HTTP metoda ni vključena v podpis, zato je ta primer nujen. Ponovitev znotraj okna 10 s je po zasnovi sprejeta (ni enkratne vrednosti), zato ni del metrike in je zapisana kot tveganje. |
| **Osnova meje** | NFR‑01 (HMAC, dovoljen odmik 10 s). Zahteva, ki ni dokazano pristna, ne sme biti obdelana. |

### B4 – Odpornost: znane ranljivosti v odvisnostih
| | |
|---|---|
| **Metrika** | Število ranljivosti visoke ali kritične stopnje (CVSS ≥ 7,0) v produkcijskih odvisnostih |
| **Meje** | ✅ 0 · ⚠️ 0 kritičnih in ≤ 2 visoki z načrtom posodobitve · ❌ ≥ 1 kritična ali > 2 visoki |
| **Merjenje** | `npm audit --omit=dev --audit-level=high` (`next/`); `govulncheck ./...` (`backend/`) |
| **Veljavnost** | Posredna mera: znane ranljivosti so glavni vektor napada (OWASP A06). Izločitev razvojnih odvisnosti in `govulncheck` (ki upošteva le dejansko klicano kodo) izboljšata veljavnost. |
| **Izvedljivost** | Da. |
| **Osnova meje** | CVSS v3.1 in običajen varnostni prag (Dependabot, Snyk): 0 kritičnih ranljivosti. |

---

## 4. Vzdrževalnost

### E1 – Modularnost: sklopljenost komponent
| | |
|---|---|
| **Metrika** | Število kršitev arhitekturnih pravil: domenski paketi `internal/httpapi/*` uvažajo drug drugega; modul v `next/src` kliče Go API mimo `lib/api/server-fetch.ts`; odjemalska komponenta uvaža strežniški modul |
| **Meje** | ✅ 0 · ⚠️ ≤ 2 kršitvi z zapisano utemeljitvijo · ❌ sicer |
| **Merjenje** | `go list -f "{{.ImportPath}} {{.Imports}}" ./internal/httpapi/...`; `grep` ali `fallow` |
| **Veljavnost** | Neposredno meri, koliko sprememba ene komponente vpliva na druge (ISO/IEC 25023 MMo‑1‑G). |
| **Izvedljivost** | Da. Za drugo pravilo so kandidati trije moduli (`server-fetch.ts`, `api/session`, `api/admin/users/role`). |
| **Osnova meje** | Arhitektura BFF (`docs/ARCHITECTURE.md`): z Go API govori samo en modul. |

### E2 – Ponovna uporabnost: skladnost s pravili kodiranja
| | |
|---|---|
| **Metrika** | Število kršitev `go vet`, `staticcheck`, `eslint` in `tsc` na 1000 vrstic kode |
| **Meje** | ✅ 0 · ⚠️ ≤ 1/KLOC, samo opozorila · ❌ katera koli napaka |
| **Merjenje** | Ukazi iz `.github/workflows/ci.yml`; število vrstic z `cloc` |
| **Veljavnost** | Koda, ki upošteva skupna pravila, je laže ponovno uporabna (ISO/IEC 25023 MRe‑2‑S). |
| **Izvedljivost** | Da, že avtomatizirano v CI. |
| **Osnova meje** | CI projekta zahteva 0 napak, opozorila pa build dopušča. |

### E3 – Analizabilnost: popolnost dnevnika napak
| | |
|---|---|
| **Metrika** | Delež mest, ki vrnejo strežniško napako (5xx) in jo hkrati zapišejo v dnevnik z `request_id` in vzrokom |
| **Meje** | ✅ ≥ 90 % · ⚠️ 50–90 % · ❌ < 50 % |
| **Merjenje** | Pregled vseh mest (71 v Go handlerjih in odgovori 5xx v BFF); na vzorcu potrditev z `ismar/errors.spec.ts` in `docker compose logs` |
| **Veljavnost** | Dnevnik je osnovni vir za diagnosticiranje vzroka napake (ISO/IEC 25023 MAn‑1‑G). |
| **Izvedljivost** | Da. `shared.WriteError` sam ne zapisuje v dnevnik, zato pregledamo vsako mesto posebej. |
| **Osnova meje** | OWASP ASVS V7.4 in OWASP Logging Cheat Sheet. 90 % dopušča napake, ki jih že zabeleži nižji sloj. |

### E4 – Spremenljivost: delež podvojene kode
| | |
|---|---|
| **Metrika** | Delež vrstic kode, ki so del podvojenega bloka (≥ 50 žetonov) |
| **Meje** | ✅ ≤ 3 % · ⚠️ 3–5 % · ❌ > 5 % |
| **Merjenje** | `npx jscpd backend/internal next/src --min-tokens 50 --ignore "**/sqlc/**,**/components/ui/**,**/*-faulty.go"` |
| **Veljavnost** | Posredna mera: podvojeno logiko je treba spremeniti na več mestih. Mere 25023 za spremenljivost bi zahtevale povezavo med commiti in napakami, ki je v projektu ni. |
| **Izvedljivost** | Da. Izločitev `*-faulty.go` je nujna, ker so te datoteke namerne kopije. |
| **Osnova meje** | Privzeti prag kakovosti SonarQube: ≤ 3 %. |

### E5 – Preizkusljivost: pokritost Go kode s testi
| | |
|---|---|
| **Metrika** | Delež izjav v `internal/httpapi/...`, ki jih izvedejo enotski testi |
| **Meje** | ✅ ≥ 75 % · ⚠️ 60–75 % · ❌ < 60 % |
| **Merjenje** | `go test ./private/tests/... -skip Faulty -coverpkg=./internal/httpapi/... -coverprofile=c.out` |
| **Veljavnost** | Meri, koliko kode je mogoče s testi izvesti in preveriti, kar je pogoj za preizkusljivost. Ne meri pa, kako težko je test napisati. |
| **Izvedljivost** | Le za Go: testi so v ločenem paketu, zato je `-coverpkg` nujen. Frontend nima orodja za enotske teste. |
| **Osnova meje** | Google Testing Blog: 60 % sprejemljivo, 75 % pohvalno, 90 % zgledno. |
