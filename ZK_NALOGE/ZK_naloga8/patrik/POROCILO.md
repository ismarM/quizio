# Naloga 8 – Izvedba presoje kakovosti (Quizio)

**Izvajalec** Patrik Kocmut · **Datum** 9. 12. 2026 · **Različica** `86fcb6f` · **Specifikacija** [Naloga 7](../../ZK_naloga7/patrik/POROCILO.md)

Merili smo vseh 12 metrik iz specifikacije. Mejne vrednosti in kriteriji odločanja so nespremenjeni.
- Kjer meritve ni bilo mogoče izvesti po načrtu ali česa ni bilo mogoče preveriti, je to navedeno ob metriki in povzeto v razdelku 5.
- Vsi testi, skripti in dokazila so v tej mapi (`ZK_naloga8/patrik/`).

**Okolje** Windows 11, Docker Compose (projekt `quizio-n8p`: PostgreSQL 16.15, Go API, produkcijski build Next.js 16.2.6).
- Go meritve smo izvedli v `golang:1.26` (go1.26.12), E2E meritve pa s Playwright 1.64.1 v Chromiumu.
- Za prijavo smo uporabili testni račun iz `testing/.env`. Vlogo (admin ali igralec) smo pred prijavo nastavili v lokalni bazi; BFF ob prijavi prepiše `is_admin` v claim seje.
- Podrobnosti so v [okolje.txt](dokazila/okolje.txt).

---

## 1. Funkcionalna ustreznost

### A1 – Popolnost in A2 – Pravilnost

Obe metriki merimo na istih 25 funkcionalnostih iz `docs/features.md`, zato sta v eni sledljivostni matriki. Stolpca pomenita:

- **Implementirana (A1)**: test ali ročna preverba potrdi, da funkcionalnost v aplikaciji obstaja in je uporabniku dosegljiva.
  - ✔ = da
  - ◐ = le delno; pri izračunu A1 šteje kot neizpolnjena
- **Pravilna (A2)**: noben test, ki pokriva funkcionalnost, ne pade.
  - ✔ = vsi testi uspešni
  - ✘ = vsaj en test pade

Viri dokazov:
- **TC-xx**: obstoječa zbirka `testing/functional_testing` (`npm run functional_tests`), [izpis](dokazila/A-functional-tests.txt).
- **N8-xx**: lastni testi te naloge, [A-funkcionalnost.spec.ts](A-funkcionalnost.spec.ts) in [A3-nadaljevanje.spec.ts](A3-nadaljevanje.spec.ts); izpisa [A](dokazila/A-playwright.txt) in [A3](dokazila/A3-playwright.txt).
- **Go**: `go test -skip Faulty`.

| # | Funkcionalnost | Dokaz | Implementirana (A1) | Pravilna (A2) |
|---|---|---|---|---|
| F01 | Ustvarjanje kviza | TC-02-02, TC-02-03, N8-U1 (zapis v bazi) | ✔ | ✔ |
| F02 | Urejanje kviza | N8-F02 (naslov, čas in odgovor shranjeni) | ✔ | ✔ |
| F03 | Brisanje/arhiviranje | N8-F03 (arhiv prek UI, DELETE → 204) | ✔ | ✔ |
| F04* | Objava / preklic objave | N8-U1: objava prek UI deluje; preklic objave je mogoč samo prek API (po objavi UI kviz zaklene, gumba *Unpublish* ni) | ◐ | ✔ |
| F05 | Vprašanja z več možnostmi | TC-02-03, TC-02-07 | ✔ | ✔ |
| F06 | Slikovna primerjalna vprašanja | N8-F06 (2 slikovna odgovora prikazana kot 2 sliki) | ✔ | ✔ |
| F07 | Točke na vprašanje | TC-02-03, N8-U1 (vrednosti 2 in 3 v bazi) | ✔ | ✔ |
| F08 | AI generiranje | N8-F08 (2 vprašanji × 4 odgovori, 1 pravilen) | ✔ | ✔ |
| F09 | Rezultati posameznega igralca | N8-U5 (Results → Review) | ✔ | ✔ |
| F10* | Lestvica kviza | N8-F23 | ✔ | ✔ |
| F11 | Registracija in prijava | prijava v vseh testih ✔; obrazec za registracijo prisoten, registracija **ni izvedena** | ✔ | ✔ (le prijava) |
| F12 | Varna seja (HTTP-only piškotek) | N8-F12: `HttpOnly`, `SameSite=Lax`, ni berljiv iz JS | ✔ | ✔ |
| F13 | Brskanje objavljenih kvizov | TC-02-08, N8-U1 | ✔ | ✔ |
| F14* | Začetek kviza | N8-U2 | ✔ | ✔ |
| F15* | Viden časovnik | N8-U2 (300 s ob začetku) | ✔ | ✔ |
| F16* | Strežniški časovnik | N8-F16: po 22,1 s brez zavihka ostane 278 s (odstopanje 0,1 s) | ✔ | ✔ |
| F17* | Sprotno shranjevanje odgovorov | N8-U2 (1 → 2 shranjena odgovora) | ✔ | ✔ |
| F18* | Samodejna oddaja | N8-F18: oddaja po 60 s, pozni odgovor zavrnjen (409) | ✔ | ✔ |
| F19* | Ročna oddaja | N8-U2 (POST finish → 200, rezultat 2/5) | ✔ | ✔ |
| F20 | Zgodovina poskusov | TC-03-01…03, N8-U4 | ✔ | ✔ |
| F21 | Tema in jezik | TC-01-02 ✔, **TC-01-03 ✘**, TC-01-04 preskočen, N8-U6 ✔ | ✔ | ✘ |
| F22 | Uporabniško ime namesto e-pošte | N8-U6 (lestvica prikaže ime, ne e-pošte) | ✔ | ✔ |
| F23* | Lestvica v živo | N8-F23: nova vrstica brez osvežitve, ~1,3 s po oddaji | ✔ | ✔ |
| F24* | Vrstni red (točke, nato čas) | Go `TestSortLeaderboardEntries`, N8-F24 | ✔ | ✔ |
| F25* | Potisk prek SSE | N8-F23 (`text/event-stream`, 0 navigacij strani) | ✔ | ✔ |

\* jedrna funkcionalnost (reševanje, časovnik, samodejna oddaja, lestvica, objava).

| Metrika | Izmerjeno | Meja | Ocena |
|---|---|---|---|
| **A1** Popolnost | **24 / 25 = 96,0 %**, jedrni del »objava« prisoten | ✅ vse jedrne in ≥ 95 % | ✅ |
| **A2** Pravilnost | **24 / 25 = 96,0 %**, vse jedrne pravilne | ✅ vse jedrne in ≥ 95 % | ✅ (pogojno, glej spodaj) |

**Opombe:**
- **A1, F04**: objava je jedrna in deluje. Preklic objave v vmesniku ne obstaja, zato smo F04 šteli kot neizpolnjeno.
- **A2, F21**: `npm run functional_tests` vrne 21 uspešnih, 1 neuspešen in 1 preskočen test.
  - TC-01-03 pade: po preklopu na slovenščino se jezik shrani, obvestilo »Profil posodobljen.« pa se ne prikaže ([slika](dokazila/slike/TC-01-03-neuspeh.png)).
  - TC-01-04 je preskočen, ker je odvisen od TC-01-03.
- **A2, Go testi**: vsi testi so uspešni ([izpis](dokazila/E5-go-test.txt)).
- **A2, ni preverjeno – odprte napake v Jiri**: načrt je zahteval izvoz odprtih napak iz Jire (KAN), ki iz okolja meritev ni bil dostopen. A2 zato temelji samo na rezultatih testov. Če bi v Jiri obstajala odprta napaka v jedrni funkcionalnosti, bi bila ocena A2 ❌.
- **A2, ni preverjeno – obravnava napak strežnika**: preverjeno je samo delovanje v običajnih pogojih. Odziv vmesnika na napake HTTP 5xx pri shranjevanju ali oddaji ni bil preverjen.
- **F11**: registracije nismo izvedli, ker bi ustvarila nov račun v Firebase.

### A3 – Primernost: dosegljivost uporabniških ciljev

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **6 / 6 = 100 %**, noben cilj ne zahteva obvoda | ✅ 100 % | ✅ |

Vse cilje smo dosegli prek vmesnika, brez ročnih URL-jev in posegov v bazo:

| Cilj | Kako je dosežen |
|---|---|
| U1 | Admin ustvari kviz in ga objavi z gumbom *Publish*. |
| U2 | Igralec začne kviz s strani podrobnosti in ga odda. |
| U3 | Prikaže se rezultat 2/5 (40 %) in vrstica na lestvici. |
| U4 | Poskus je viden na nadzorni plošči. |
| U5 | Admin odpre poskus igralca prek *Results → Review*. |
| U6 | Ime, tema in jezik se shranijo v profilu. |

Dokazila so [zaslonske slike](dokazila/slike/) U1–U6. U5 je bil v načrtu predviden kot ročni korak, izveden pa je bil avtomatsko z zaslonsko sliko.

**Skupna ocena – funkcionalna ustreznost: ✅ SPREJEMLJIVA** (A1 ✅, A2 ✅, A3 ✅; nobena ❌ in nobena ⚠️).

Ocena je pogojna, ker odprte napake v Jiri in obravnava napak strežnika niso bile preverjene. Edina zaznana pomanjkljivost je manjkajoče obvestilo pri preklopu jezika (F21, ni jedrna) in manjkajoč preklic objave v vmesniku (F04).

---

## 2. Varnost

### B1 – Zaupnost: zaščita vstopnih točk brez seje

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **18 / 18 = 100 %** (13 strani in 5 BFF poti) | ✅ 100 % | ✅ |

V brskalniku brez seje vseh 13 strani preusmeri na `/login`, podatki kviza in uporabnika pa se ne prikažejo. Vseh 5 BFF poti vrne 401 ([izpis](dokazila/B1-B2-rezultati.txt), [test](B-varnost.spec.ts)).

### B2 – Celovitost: zavrnitev administratorskih operacij navadnemu uporabniku

| Sloj | Izmerjeno | Meja | Ocena |
|---|---|---|---|
| BFF | **12 / 13 = 92,3 %** | ❌ < 100 % na BFF | ❌ |
| Go API | **12 / 12 = 100 %** (AI generiranje nima Go poti) | | |

- Kateri sloj je zavrnil zahtevo, smo določili po obliki odgovora 403: BFF vrne `{"error":"Forbidden"}`, Go pa `{"error":"forbidden","message":…}`.
- **Sprememba vloge** prek `PATCH /api/proxy/users/{id}/role` gre skozi BFF, ker pot ni v `adminRules`, in jo zavrne šele Go. Namenska pot `/api/admin/users/role` je zaščitena že v BFF.
- Kontrolni md5 tabel Quiz, Question, Answer in User je pred meritvijo in po njej enak, zato se podatki niso spremenili.
- Kontrola z admin sejo vrne 200, kar potrjuje, da je bila meritev veljavna.
- **Tveganje izven populacije**: `POST /api/upload` preverja le sejo, ne vloge.

### B3 – Avtentičnost: zavrnitev nepristnih zahtev na Go API

| Izmerjeno | Meja | Ocena |
|---|---|---|
| Go test: **12 / 13 = 92,3 %**; živi API: **11 / 12 = 91,7 %** | ❌ < 100 % | ❌ |

- Vse spremembe zahteve (podpis, ključ, časovni žig ±11 s, pot, telo, identitetne glave) so zavrnjene s 401, razen **spremembe HTTP metode**.
  - Metoda ni del podpisa, zato podpis za `GET` velja tudi za `DELETE` (204).
  - Dokazila: [Go test](dokazila/B3-go-test.txt), [živi API](dokazila/B3-zivi-api.txt).
- **Dodatna ugotovitev:** zahteva brez podpisa z glavo `X-Real-IP: 127.0.0.1` (ali `X-Forwarded-For`) vrne **200** z neobjavljenimi kvizi.
  - Vzrok: `middleware.RealIP` nastavi `RemoteAddr` iz glave pred `IntegrityMiddleware`, ta pa zahteve s 127.0.0.1 ne preverja.
  - Posledica: preverjanje HMAC je mogoče v celoti obiti, identitetne glave (`X-User-IsAdmin`) pa ponarediti.

### B4 – Odpornost: znane ranljivosti v odvisnostih

| Izmerjeno | Meja | Ocena |
|---|---|---|
| npm: **4 kritične + 19 visokih** ranljivih paketov; Go: **2 visoki** | ❌ ≥ 1 kritična | ❌ |

- `npm audit --omit=dev` ([izpis](dokazila/B4-npm-audit.txt)): kritična je neposredna odvisnost `next` 16.2.6 (RCE, popravek v 16.5.1).
- `govulncheck` ([izpis](dokazila/B4-govulncheck.txt)) najde 5 ranljivosti v dejansko klicani kodi:
  - chi `RealIP`: 2 × HIGH (GHSA-rjr7-jggh-pgcp, GHSA-9g5q-2w5x-hmxf) in 1 × MODERATE. To je isti vektor kot obvod pri B3.
  - `golang.org/x/text`: 2 ranljivosti brez objavljene ocene CVSS.

**Skupna ocena – varnost: ❌ NESPREJEMLJIVA** (B1 ✅, B2 ❌, B3 ❌, B4 ❌; že ❌ v B2 ali B3 pomeni nesprejemljivost).

---

## 3. Vzdrževalnost

### E1 – Modularnost: kršitve arhitekturnih pravil

**Kaj se meri:** število mest v kodi, ki kršijo eno od treh pravil arhitekture BFF. Vsaka taka odvisnost pomeni, da sprememba enega modula zahteva spremembo drugega.

| Pravilo | Postopek | Kršitve |
|---|---|---|
| Domenski paketi `internal/httpapi/*` ne uvažajo drug drugega | `go list` uvozov ([izpis](dokazila/E1-go-list.txt)) | 0 (vsi uvažajo le `shared`) |
| Z Go API govori samo `lib/api/server-fetch.ts` | iskanje `GO_BACKEND_URL` in `applyHmacHeaders` v `next/src` | **2**: `app/api/session/route.ts`, `app/api/admin/users/role/route.ts` (lastna funkcija `backendFetch`) |
| Odjemalska komponenta ne uvaža strežniškega modula | 18 datotek `"use client"` proti modulom `server-only`, `firebase-admin`, `supabase` | 0 |

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **2 kršitvi**, utemeljitev zapisana le za eno | ⚠️ ≤ 2 kršitvi z zapisano utemeljitvijo, sicer ❌ | ❌ |

Za `session/route.ts` je razlog zapisan v `docs/ARCHITECTURE.md` (sinhronizacija uporabnika še pred obstojem seje). Za `admin/users/role/route.ts` zapisane utemeljitve ni.

### E2 – Ponovna uporabnost: kršitve pravil kodiranja

**Kaj se meri:** število napak in opozoril štirih orodij za statično analizo (`go vet`, `staticcheck`, `eslint`, `tsc`), normalizirano na 1000 vrstic kode.

| Orodje | Kršitve |
|---|---|
| `go vet` | 0 |
| `staticcheck` | 0 |
| `eslint` (91 datotek) | 0 napak, 0 opozoril |
| `tsc --noEmit` | 0 |
| Velikost kode (`cloc`, brez `sqlc`, `components/ui`, `*-faulty.go` in testov) | Go 3 296 + TS 10 408 = 13 704 vrstic |

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **0 / 13,704 KLOC = 0** | ✅ 0 | ✅ |

Izpisi: [Go](dokazila/E2-go.txt), [eslint](dokazila/E2-eslint.txt), [tsc](dokazila/E2-tsc.txt), [cloc](dokazila/E2-cloc.txt).

### E3 – Analizabilnost: popolnost dnevnika napak

**Kaj se meri:** delež mest v kodi, kjer strežnik vrne napako 5xx, ki napako hkrati zapišejo v dnevnik z identifikatorjem zahteve (`request_id`) in vzrokom. Brez tega zapisa razvijalec napake, ki jo je videl uporabnik, ne more najti v dnevniku.

| Sloj | Mesta z odgovorom 5xx | Zapišejo vzrok | Zapišejo `request_id` | Izpolnjujejo oboje |
|---|---|---|---|---|
| Go API (`WriteError` s 5xx) | 71 | 0 | 0 | 0 |
| BFF (`next/src/app/api`, lastni odgovori 5xx) | 11 | 6 | 0 | 0 |
| **Skupaj** | **82** | 6 | 0 | **0** |

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **0 / 82 = 0 %** | ❌ < 50 % | ❌ |

- **Go**: noben handler pred odgovorom 5xx ne kliče `log.*`. `middleware.RequestID` sicer ustvari ID, vendar ni vključen noben logger, ki bi ga zapisal.
- **BFF**: 6 mest zapiše vzrok s `console.error`, ostalih 5 ne zapiše ničesar. `request_id` se v BFF ne uporablja.
- Seznama mest: [Go](dokazila/E3-go-5xx-mesta.txt), [BFF](dokazila/E3-bff-5xx-mesta.txt).
- Vzorčna potrditev ([izpis](dokazila/E3-vzorec.txt)):
  - Ob ustavljenem PostgreSQL Go vrne `500 get_quiz_failed` brez glave `X-Request-Id`, v dnevniku vsebnika pa ni nobenega zapisa.
  - Ob ustavljenem Go BFF vrne 502 in zapiše `Proxy error … ENOTFOUND backend`, brez `request_id`.

### E4 – Spremenljivost: delež podvojene kode

**Kaj se meri:** delež vrstic, ki so del ponovljenega bloka (≥ 50 žetonov), izmerjen z `jscpd` nad `backend/internal` in `next/src`, brez generirane kode in `*-faulty.go`. Podvojeno logiko je treba ob spremembi popraviti na več mestih.

| Del | Vrstic | Podvojenih | Delež |
|---|---|---|---|
| Go | 4 087 | 650 | 15,9 % |
| TSX/TS/JS | 15 020 | 188 | 1,3 % |
| CSS, SQL | 1 196 | 0 | 0 % |
| **Skupaj** | **20 303** | **838** (57 klonov) | **4,13 %** |

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **4,13 %** | ⚠️ 3–5 % | ⚠️ |

Podvajanje je skoncentrirano v Go handlerjih, ki ponavljajo enak vzorec branja parametrov, preverjanja vloge in obravnave napak ([poročilo](dokazila/E4-jscpd.txt)).

### E5 – Preizkusljivost: pokritost Go kode s testi

**Kaj se meri:** delež izvršljivih izjav v `internal/httpapi/...`, ki jih izvedejo enotski testi (`go test -coverpkg`, brez `*-faulty.go`).

| Paket | Pokrite izjave | Pokritost |
|---|---|---|
| `shared` | 103 / 122 | 84,4 % |
| `attempts` | 76 / 289 | 26,3 % |
| `quizzes` | 3 / 479 | 0,6 % |
| `questions` | 0 / 163 | 0 % |
| `users` | 0 / 184 | 0 % |
| `httpapi` (middleware, router) | 0 / 102 | 0 % |
| **Skupaj** | **182 / 1 339** | **13,6 %** |

| Izmerjeno | Meja | Ocena |
|---|---|---|
| **13,6 %** | ❌ < 60 % | ❌ |

- Testi pokrivajo pomožne funkcije (`shared`) in del poskusov, handlerji kvizov, vprašanj in uporabnikov ter oba middlewara pa so brez testov.
- Ukaz iz načrta v imenovalec ne vključi paketov, ki jih testi ne uvozijo. Z njim dobimo 20,4 %, kar je prav tako ❌. Zato smo v ukaz dodali `./internal/httpapi/...` ([povzetek](dokazila/E5-povzetek.txt)).

**Skupna ocena – vzdrževalnost: ❌ NESPREJEMLJIVA** (E1 ❌, E2 ✅, E3 ❌, E4 ⚠️, E5 ❌).

Koda je skladna s pravili orodij. Napak strežnika pa ni mogoče slediti v dnevniku, večina Go handlerjev nima testov, en modul pa krši pravilo enotnega dostopa do Go API.

---

## 4. Sklep

| Karakteristika | Ocene metrik | Skupaj |
|---|---|---|
| Funkcionalna ustreznost | A1 ✅, A2 ✅ (pogojno), A3 ✅ | ✅ |
| Varnost | B1 ✅, B2 ❌, B3 ❌, B4 ❌ | ❌ |
| Vzdrževalnost | E1 ❌, E2 ✅, E3 ❌, E4 ⚠️, E5 ❌ | ❌ |

**Izdelek po kriteriju odločanja ni sprejemljiv**, ker varnost in vzdrževalnost nista sprejemljivi. Rezultati veljajo za commit `86fcb6f`, lokalno okolje Docker in Chromium.

Prednostni popravki:
1. Odstrani `middleware.RealIP` ali obvod za 127.0.0.1 in v podpis vključi HTTP metodo (B3).
2. Dodaj `/users/{id}/role` v `adminRules` (B2).
3. Posodobi `next` in `chi` (B4).
4. Dodaj beleženje napak 5xx z `request_id` (E3).

---

## 5. Odstopanja od načrta in nepreverjene postavke

| Metrika | Načrt | Izvedba |
|---|---|---|
| A2 | Izvoz odprtih napak iz Jire | **Ni izvedeno.** Jira iz okolja meritev ni bila dostopna, zato A2 temelji samo na rezultatih testov. |
| A2, A3 | Dodatne E2E zbirke | Uporabili smo samo obstoječo zbirko `testing/functional_testing` in lastne teste te naloge. Ti pokrivajo vseh 25 funkcionalnosti in 6 ciljev. |
| A2 | – | **Ni preverjeno:** obravnava napak strežnika (HTTP 5xx) v vmesniku. |
| A1 (F06) | Ročno | Sliki sta podani kot URL lokalnih datotek (`next.svg`, `vercel.svg`) in nista naloženi v Supabase, da ne pišemo v zunanjo shrambo. |
| A1 (F08) | Ročno | Izveden en dejanski klic Gemini prek BFF. |
| A1 (F11) | – | **Registracija ni izvedena**, ker bi ustvarila nov račun v Firebase. Preverjena je le prijava. |
| A1 (F24) | – | Za preverbo vrstnega reda smo v bazo dodali dva testna igralca. Gre le za pripravo podatkov. |
| A3 (U5) | Ročno | Avtomatizirano z zaslonsko sliko. |
| B2 (Go) | `httptest` + `sqlmock` | Podpisane zahteve (`X-User-IsAdmin: false`) na živi Go API in kontrolni md5 baze. Meritev zajame prave handlerje in bazo. |
| B3 | Go test + `curl` | [integrity_b3_test.go](integrity_b3_test.go) teče v začasni kopiji modula in ne spreminja repozitorija. Namesto `curl` smo uporabili [meritev-b3-api.mjs](meritev-b3-api.mjs), ker je treba izračunati HMAC. |
| E3 | Vzorec z obstoječim testom napak | Vzorec smo sprožili z ustavitvijo PostgreSQL oziroma Go ([meritev-e3-vzorec.sh](meritev-e3-vzorec.sh)). |
| E5 | `go test ./private/tests/...` | Dodali smo `./internal/httpapi/...`, da so v imenovalcu tudi paketi brez testov (glej E5). |

**Ponovitev** (iz korena, ob delujočem `docker compose -p quizio-n8p up -d --build`):

```powershell
npm run functional_tests
docker run --rm -v "${PWD}:/src" -w /src/backend golang:1.26 sh /src/ZK_NALOGE/ZK_naloga8/patrik/meritve-go.sh
docker run --rm -v "${PWD}:/src" -w /src/backend golang:1.26 sh /src/ZK_NALOGE/ZK_naloga8/patrik/meritve-go-pokritost.sh
docker run --rm -v "${PWD}:/src" golang:1.26 sh /src/ZK_NALOGE/ZK_naloga8/patrik/meritve-b3.sh
node ZK_NALOGE/ZK_naloga8/patrik/meritev-b3-api.mjs
cd ZK_NALOGE/ZK_naloga8/patrik; foreach ($s in "A-funkcionalnost","A3-nadaljevanje","B-varnost") { $env:SPEC="$s.spec.ts"; node ../../../testing/functional_testing/node_modules/@playwright/test/cli.js test -c playwright.config.ts }
```
