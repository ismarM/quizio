# Naloga 10 – SonarQube v cevovodu CI (Quizio)

## 1. Izbira različice

Uporabljen je **SonarQube Community Build** (`sonarqube:community`, 26.12), enak kot v [nalogi 9](../../ZK_naloga9/patrik/POROCILO.md). Teče kot servisni vsebnik v jobu GitHub Actions. Ne potrebuje zunanjega računa ne skrivnosti, a je efemeren: po koncu joba ugasne, zato ni zgodovine analiz in rezultate je treba izvoziti. SonarQube Cloud bi zahteval račun in `SONAR_TOKEN` v repozitoriju, do katerega nimam skrbniškega dostopa.

## 2. Delovanje cevovoda

Spremembe so na branchu [`ZK_naloga10_Patrik`](https://github.com/ismarM/quizio/tree/ZK_naloga10_Patrik) (`.github/workflows/ci.yml`, `sonar-project.properties`). CI se zažene ob vsakem pushu na katerikoli branch (`branches: ['**']`), ob vsakem PR-ju in ročno. Job `sonarqube` teče vzporedno z jobom Frontend in Backend in ni odvisen od njiju:

1. zažene vsebnik `sonarqube:community` na `localhost:9000`;
2. `go test -coverprofile` ustvari pokritost Go; poti modula se s `sed` prepišejo v absolutne, ker `go.mod` ni v korenu repozitorija;
3. `npm ci` v `next/` (tipi za analizo TypeScript);
4. počaka, da je strežnik `UP`;
5. prek REST API zamenja geslo, ustvari žeton in quality gate »Quizio«;
6. `sonarqube-scan-action` analizira `backend/internal`, `backend/cmd` in `next/src` (brez generirane kode `sqlc` in shadcn/ui) in čaka na quality gate; če ta ne uspe, job pade;
7. rezultate izvozi v povzetek joba in artefakt `sonarqube-report`, tudi ob padcu.

Na branchu so odstranjeni tudi namerno pokvarjeni testi iz naloge 2 (in kopiji `*-faulty.go`), zaradi katerih je job Backend vedno padel.

## 3. Quality gate

Quality gate je nabor pogojev, ki jih mora analiza izpolniti; če kateri ne uspe, job `sonarqube` pade. Privzeti gate »Sonar way« preverja samo novo kodo. Na efemernem strežniku je vsaka analiza prva in nove kode ni, zato bi vedno uspel. Gate »Quizio« zato preverja celotno kodo:

| Pogoj (metrika) | Prag | Gate pade, če |
|---|---|---|
| Ocena varnosti (`security_rating`) | A | je ocena slabša od A (`GT 1`) |
| Ocena zanesljivosti (`reliability_rating`) | najmanj C | je ocena slabša od C (`GT 3`) |
| Ocena vzdrževalnosti (`sqale_rating`) | A | je ocena slabša od A (`GT 1`) |
| Podvojene vrstice (`duplicated_lines_density`) | ≤ 10 % | je delež večji od 10 % (`GT 10`) |
| Pokritost s testi (`coverage`, samo Go) | ≥ 10 % | je pokritost manjša od 10 % (`LT 10`) |

**Ocene A–E** so lestvica SonarQube. API jih vrača kot števila 1–5 (1 = A, 2 = B, 3 = C, 4 = D, 5 = E), zato so pragovi zapisani kot `GT 1` (slabše od A) ali `GT 3` (slabše od C).

- **Varnost in zanesljivost** se ocenjujeta po najhujši odprti težavi: ranljivosti (varnost) oziroma hrošču (zanesljivost). A = nobene težave, B = vsaj ena *minor*, C = vsaj ena *major*, D = vsaj ena *critical*, E = vsaj ena *blocker*.
- **Vzdrževalnost** se ocenjuje po razmerju tehničnega dolga: ocenjeni čas za odpravo vseh *code smells* deljeno z ocenjenim časom razvoja kode (30 min na vrstico). A ≤ 5 %, B 6–10 %, C 11–20 %, D 21–50 %, E > 50 %.

**Od kod so pragovi.** Pogoje in lestvico ocen določa SonarQube; »Sonar way« zahteva oceno A za vse tri ocene, ≤ 3 % podvojenih vrstic in ≥ 80 % pokritosti, a samo na novi kodi. Za celotno kodo smo pragove prilagodili projektu:
- varnost in vzdrževalnost: **A** kot v »Sonar way« – ranljivosti ne sprejmemo nobene;
- zanesljivost: **C** – dovoljeni so manjši in srednji hrošči, *critical* in *blocker* pa ustavijo cevovod;
- podvojenost **10 %** in pokritost **10 %**: stara koda bi strožje pragove »Sonar way« takoj kršila, zato pragova preprečujeta le poslabšanje trenutnega stanja (podvojenost E4 in pokritost E5 iz modela kakovosti nalog 7–9).

## 4. Prikaz rezultatov v GitHub Actions

Strežnik SonarQube po koncu joba ugasne, zato spletnega vmesnika ni. Rezultat analize je na strani zagona: *Actions* → zagon *CI* → *Summary*.

- **Graf jobov** (okvir `ci.yml`, `on: push`) prikazuje tri jobe, ki tečejo vzporedno: *Frontend + BFF (Next.js)*, *Backend (Go)* in *SonarQube (Community Build)*, vsak s svojim stanjem (✓ uspel / ✗ padel) in trajanjem. Zelena kljukica pri SonarQube pomeni, da sta analiza in quality gate uspela; ob padcu gate-a bi bil job rdeč.
- **SonarQube (Community Build) summary** je povzetek, ki ga v `$GITHUB_STEP_SUMMARY` zapiše korak *Export SonarQube results*:
  - naslov z oznako commita (npr. `1a43ad8`), ki je bil analiziran;
  - **Quality gate:** `OK` (vsi pogoji izpolnjeni) ali `ERROR` (vsaj eden ni);
  - tabela pogojev: **Pogoj** je metrika iz razdelka 3, **Dejanska vrednost** je izmerjena vrednost (ocene kot števila 1–5), **Prag** je primerjava, pri kateri pogoj pade (npr. `GT 3` = slabše od C), **Stanje** je `OK` ali `ERROR` za ta pogoj;
  - tabela meritev: NCLOC, število hroščev, ranljivosti, varnostnih točk in *code smells* z ocenami A–E, tehnični dolg v minutah, pokritost Go, podvojene vrstice in ciklomatična kompleksnost;
  - število odprtih težav po resnosti (*blocker*, *critical*, *major*, *minor*, *info*).

Podrobni seznam težav (datoteka, vrstica, pravilo) je v artefaktu `sonarqube-report` pod *Artifacts* na isti strani.
