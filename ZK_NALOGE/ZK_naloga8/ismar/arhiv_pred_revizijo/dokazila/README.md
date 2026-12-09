# Dokazila – Naloga 8, Ismar

Končne odločitve so v `../POROCILO.md`. Datoteke so dejanski izhodi merilnikov;
prvotni neveljavni teki niso izbrisani ali predstavljeni kot uspehi.

| Datoteka | Vsebina |
|---|---|
| `FC-1.json`, `FC1-*.png` | 11 neodvisnih vektorjev, odziv Go, dejanski prikaz UI in razvrstitev |
| `FC-2.json` | 3 × 5 scenarijev, HTTP kode, stanje odgovorov in strežniški časi |
| `TB-1.json` | Končna celotna serija 3 × 50, surovi časovni odčitki, kalibracija in meje |
| `TB1-observer-cleanup.json` | Potrdilo odstranitve začasnega merilnega sprožilca in funkcije |
| `TB-2.json` | Končni agregati treh pravilno označenih tekov k6 |
| `TB2-[1-3]-summary.json` | Izvirni povzetki k6 s kriteriji in rezultati |
| `TB2-[1-3]-console.txt` | Izhodi procesov k6, vključno z neuspelimi kriteriji |
| `TB2-[1-3]-samples.json.gz` | Stisnjeni surovi časovni vzorci k6; brez piškotkov ali teles zahtev |
| `CA-1.json` | 3 × 50 odgovorov, latence, lestvice in podatki baze za primerjavo |
| `AU-1.json` | 10 negativnih primerov, 3 pozitivne kontrole, zgoščene vrednosti pred/po |
| `IN-1.json` | 38 negativnih kombinacij, 19 administratorskih kontrol |
| `okolje.json`, `predpogoji.json` | Zadnja preverjena konfiguracija in različice; commit velja za vse teke |
| `schema.sql` | Dejanska aplikacijska shema izolirane baze, brez podatkov ali skrivnosti |

## Začetni neveljavni oziroma prekinjeni teki

- `FC-1-error.json`, `FC-2-error.json`: priprava kviza se je ustavila pred merjenjem zaradi
  neskladnih časovnih pasov. Sledila sta celotna teka v UTC.
- `TB-2-error.json` in `TB2-initial-tool-error.txt`: k6 je zavrnil neveljavno agregacijo gauge
  že pri pripravi. Pred validnim bremenom je merilni tip popravljen.
- `TB1-initial-interrupted.json` in `TB-1-error.json`: ohranjenih 149 vzorcev iz izvornega
  postopka; del je neodločen, zadnji dogodek pa se ni izmeril po spremembi omrežnega naslova.
  Celotna nova serija uporablja dokumentirano metodo z merilnim opazovalcem.
- `CA-1-error.json`: priprava ni uspela, ko prejšnji lokalni naslov ni bil več dosegljiv.
  Tri polne ponovitve so izvedene po preverjanju stabilnega lokalnega naslova.
- `TB2-initial-phase/`: prva serija z napačno referenco za faze. `OBRAVNAVA.json` pojasni,
  zakaj je zabeleženi delni FAIL iz te serije neveljaven za predpisani stabilni kriterij.
  Drugi tek je zavestno ustavljen; njegovi surovi podatki in povzetek ostanejo arhivirani.
  Nato so vsi trije teki ponovljeni s pravilno referenco začetka scenarija.

`TB-*.json` s končno odločitvijo ne združuje neveljavnih in veljavnih tekov v eno statistiko.
V poročilu so zapisani razlogi za ponovitve. Vzorcev počasnih ali neuspešnih zahtev iz končnih
tekov nisem izločal. Sledi Playwright s podatki sej ne prilagam; slike so samo strani rezultatov.
