# Quizio – Model kakovosti in specifikacija merjenja (Naloga 7)

## Namen in obseg

Za lokalni Quizio smo izbrali tri karakteristike iz modela ISO/IEC 25010:2023, po eno podkarakteristiko na karakteristiko. Presojo smo načrtovali po okviru ISO/IEC 25040:2024. Predmet presoje so spletni vmesnik in Next.js BFF, Go API ter PostgreSQL v obsegu treh spodnjih meritev.

| Karakteristika | Izbrana podkarakteristika | Utemeljitev izbire |
|---|---|---|
| Functional suitability (funkcionalna ustreznost) | Functional completeness (funkcionalna popolnost) | M01 pokaže, ali je vseh osem osnovnih funkcionalnih sklopov implementiranih in preverljivih z obstoječimi testnimi primeri. |
| Reliability (zanesljivost) | Recoverability (obnovljivost) | M05 pokaže, ali lahko uporabnik po zaprtju zavihka nadaljuje reševanje in obdrži že shranjeni odgovor. |
| Performance efficiency (učinkovitost delovanja) | Capacity (zmogljivost) | M07 uporabi obstoječi profil iz Naloge 4 in en bralni endpoint. Na petih stopnjah preverimo odzivni čas, napake in veljavnost odgovorov. |

## Metrike in kriteriji odločanja

| ID | Metrika in formula | Ustrezno | Delno ustrezno | Neustrezno |
|---|---|---|---|---|
| M01 | Pokritost osmih osnovnih sklopov: `100 × I / 8 %`. `I` je število sklopov, ki imajo implementacijo in preverljiv testni primer. | 100 % | 87,5 % do manj kot 100 % | Manj kot 87,5 % |
| M05 | Uspešno obnovljeni poskusi v največ 10 s: `100 × Q / 10 %`. `Q` je število obnovitev z uporabnim stanjem in ohranjenimi odgovori. | Najmanj 90 % | 80 % do manj kot 90 % | Manj kot 80 % |
| M07 | `Rmax` je najvišja trajna hitrost v zahtevah na sekundo, pri kateri ta in vse nižje preizkušene stopnje dosežejo p95 pod 1500 ms, manj kot 1 % napak in veljavne odzive. | Najmanj 10 zahtev/s | Od 8 do manj kot 10 zahtev/s | Manj kot 8 zahtev/s |

Pri M01 je cilj pokritih osem sklopov. En manjkajoč sklop pomeni delno ustreznost. Pri M05 je 10 s predlagani uporabniški cilj, pri desetih ponovitvah pa mora za oceno *ustrezno* uspeti vsaj devet obnovitev. Meje M07 izhajajo iz Omarjeve specifikacije Naloge 4. Vse številčne meje veljajo v okviru projektne presoje.

## Postopek merjenja

**M01.** Pregledamo zahteve, implementacijo in konkretne obstoječe testne primere. Za vsak sklop v matriko vpišemo sled do kode in testnega primera. Sklop šteje enkrat, če ima obe sledi. Pred meritvijo določimo naslednjih osem sklopov:

1. Prijava in seja.
2. Brskanje in podrobnosti kviza.
3. Skrbniško upravljanje kviza.
4. Sestavljanje vprašanj.
5. Reševanje in shranjevanje odgovorov.
6. Zaključek in rezultat.
7. Zgodovina in nastavitve uporabnika.
8. Lestvica.

**M05.** S Playwrightom pripravimo testne poskuse z že shranjenim odgovorom. V desetih ponovitvah zapremo zavihek in v istem prijavljenem kontekstu ponovno odpremo isti poskus. Monotoni časovnik merimo od začetka navigacije do prikaza naslednjega vprašanja, nato preverimo identiteto poskusa in shranjeni odgovor. Kot uspeh šteje samo obnovitev v največ 10 s, ki izpolni vse pogoje.

**M07.** Po kontrolnem zahtevku z Autocannonom zapored izmerimo stopnje 8, 9, 10, 11 in 12 zahtev/s. Vsaka traja 120 s. Pošiljamo samo prijavljene zahteve `GET http://localhost:3000/api/proxy/categories`. Zabeležimo p95, število poslanih zahtev in neuspeh zaradi statusa HTTP, časovne prekoračitve ali omrežne napake. Stopnja mora imeti veljaven JSON kategorij pri vseh odgovorih HTTP 200. Delimo število neuspelih zahtev s številom poslanih zahtev, da dobimo delež napak.

## Veljavnost in izvedljivost

| ID | Kaj lahko ugotovimo | Pogoji in omejitve |
|---|---|---|
| M01 | Matrika sledljivosti je posredni kazalnik funkcionalne popolnosti. | Potrebujemo zahteve, kodo in scenarije. Ocena velja za izbranih osem sklopov. |
| M05 | Ponovno odprtje shranjenega poskusa neposredno preverja obnovljivost izbranega uporabniškega toka. | Potrebujemo lokalni Quizio, namenska računa in Playwright. Primer zajema zaprtje zavihka pri delujoči storitvi. |
| M07 | Stopnje neposredno preverijo trajno zmogljivost seznama kategorij pri določenem profilu. | Potrebujemo lokalni Quizio z vsaj eno kategorijo, veljavno sejo in Autocannon. Ugotovitev velja za ta endpoint, konfiguracijo in preizkušene stopnje. |

Pri vsaki karakteristiki uporabimo razred njene edine izbrane metrike. Razred se nanaša na preizkušeni obseg karakteristike. Podatke in dokazila meritev zberemo v [poročilu o presoji (Naloga 8)](../../ZK_naloga8/omar/POROCILO.md).

## Viri

- ISO/IEC 25010:2023, [Product quality model](https://www.iso.org/standard/78176.html).
- ISO/IEC 25040:2024, [Quality evaluation framework](https://www.iso.org/standard/83467.html).
- Quizio, [funkcionalne zahteve](../../../docs/features.md).
- [Specifikacija Naloge 4](../../ZK_naloga4/omar/SPECIFIKACIJA_TESTA.md) in [Playwright scenariji Naloge 6](../../ZK_naloga6/omar/testi/additional.spec.ts).
