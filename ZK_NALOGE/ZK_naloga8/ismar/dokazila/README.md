# Kazalo dokazil – Naloga 8, Ismar

**Primarna dokazila po reviziji** določa [verification.json](review/verification.json).
Nobeni stari rezultati niso izbrisani ali združeni z novimi meritvami.

| Metrika | Končno dokazilo | Kaj lahko preverim |
|---|---|---|
| FC-1 | [review/original/FC-1.json](review/original/FC-1.json), slike FC1-* v isti mapi | 11 konstantnih pričakovanj, dejanski rezultat Go in UI, celotne lestvice |
| FC-2 | [review/original/FC-2.json](review/original/FC-2.json) | 3 × 5 scenarijev, časi baze, intervali, kode in odgovori |
| TB-1 | [TB-1.json](TB-1.json) – ohranjena natančnejša serija | 150 časovnih vzorcev, kalibracija, zgornja meja in identiteta poskusa |
| TB-1 ponovitev | [review/original/TB-1.json](review/original/TB-1.json) | 150 vzorcev prvotne metode brez opazovalca, 2 neodločena; izid INVALID |
| TB-2 | [review/clean/TB-2.json](review/clean/TB-2.json) | 3 teki na 10 kvizih; oba p95, napake, prekinitve, VU in odločitve |
| CA-1 | [review/original/CA-1.json](review/original/CA-1.json) | 3 × 50 odgovorov, posamezne latence, dejanski odgovori in lestvice |
| AU-1 | [review/original/AU-1.json](review/original/AU-1.json) | 10 negativnih primerov, 3 pozitivne kontrole, odzivi in reference stanj |
| IN-1 | [review/original/IN-1.json](review/original/IN-1.json) | 38 negativnih primerov, 19 administratorskih kontrol, odzivi in reference stanj |

## Surovi podatki in neodvisna kontrola

- `review/clean/TB2-[1-3]-samples.json.gz`: vsi vzorci k6; `*-summary.json` in `*-console.txt`
  sta izvirna povzetka in izpisa procesa. Ne vključujejo piškotkov ali gesel.
- `review/clean-setup/setup.json`, `seed-used.sql`: natančen popis semena in uporabljeni SQL.
  TRUNCATE je odstranjen; seme je uporabljeno samo v novi preverjeno prazni bazi.
- `review/clean/dataset-after.json`: bralni popis po treh tekih, primerjan s stanjem pred njimi.
- `review/original/http.jsonl`: dejanski odzivi merilnih API zahtev, brez podpisov in sej.
- `review/original/states/<sha256>.json.gz`: dejanska stanja šestih tabel za AU-1/IN-1;
  hash se izračuna iz odpakiranih izvirnih bajtov. Isti stanji se hranita samo enkrat.
- `review/original/fixture-audit.json`: bralni zajem ohranjenih vrstic, referenciranih v starih
  in novih dokazilih (40 kvizov, 964 poskusov), ne rekonstrukcija preteklih omrežnih dogodkov.
- `review/original/TB1-instrumentation.json`: odsotnost dodatnega merilnega sprožilca v novi seriji.
- `review/*/predpogoji.json` in `okolje.json`: konfiguracija in različice ob ponovitvi.
  `review/clean/okolje-revised.json` dokumentira popravek trdo zapisanega opisa vrat 3001 na
  dejanskih 3002; izvirni opis je ohranjen, meritve niso spremenjene.
- [verification.json](review/verification.json): izhodi samostojnega Python preverjanja.

## Ohranjeni prejšnji rezultati in neveljavni teki

Datoteke `FC-1.json`, `FC-2.json`, `TB-2.json`, `CA-1.json`, `AU-1.json`, `IN-1.json` v tej
korenski mapi so predrevizijske meritve. Stari TB-2 se nanaša na 84 objavljenih kvizov; vsi
njegovi povzetki in surovi vzorci so ohranjeni. Stari `TB-1.json` je natančnejša serija, ki po
neodločeni ponovitvi prvotne metode ostaja primarno dokazilo s pojasnjenimi omejitvami.

Začetni `*-error.json`, `TB1-initial-interrupted.json`, `TB2-initial-tool-error.txt` in mapa
`TB2-initial-phase/` ostajajo. Razlogi: neskladen časovni pas pri pripravi, napačna agregacija
merilnega tipa, sprememba lokalnega omrežnega naslova in napačna časovna referenca faze.
Njihovih delnih rezultatov ne štejem kot veljavne končne PASS/FAIL.

Pri novi pripravi je ohranjena tudi zavrnjena nepotrebna sprememba identitetnega ID-ja
(`review/clean-setup/initial-identity-error.json`). Seme je bilo že uspešno ustvarjeno; po
zavrnitvi je ostalo nespremenjeno in nato bralno preverjeno. To ni napaka merjene aplikacije.

Celotno predrevizijsko gradivo je dodatno nespremenjeno kopirano v `../arhiv_pred_revizijo/`,
kjer ga potrjuje izvirni manifest. Podrobnejša obravnava vseh prilagoditev je v tehnični prilogi.
