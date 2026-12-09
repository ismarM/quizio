# Pogovor z agentom UI – Quizio, Naloga 8

## Uporabnik

iz naloge 7 si boš zbral iz vsake karakteristike eno pod karakteristiko. To se pravi za naš primer izberi tri teste (enega iz Functionaly suitability, enega iz reliability in enega iz performance efficiency). Tudi uredil boš poročilo ki so izbrane te karakteristike. Izberi tiste teste ki so najlažji za implementirat in razložiti. Imam naslednjo nalogo: **Navodilo naloge:**

V okviru naloge boste izvedli meritve po specifikaciji, ki ste jo pripravili v Nalogi 7. Izvedite meritve za vse metrike iz specifikacije in zapišite pridobljene vrednosti. Za vsako metriko uporabite kriterije odločanja in ugotovite, ali je mejna vrednost dosežena. Nato uporabite kriterije za vrednotenje in za vsako izbrano karakteristiko ugotovite, v kolikšni meri rešitev izpolnjuje zahteve glede kakovosti.

Če katere od metrik ni bilo mogoče izmeriti tako, kot ste načrtovali, to zapišite, pojasnite razlog in opišite, kako ste specifikacijo prilagodili. Mejnih vrednosti po izvedbi meritev ne spreminjajte, razen če spremembo utemeljite z razlogom, ki ni povezan z dobljenim rezultatom.

Pripravite poročilo o presoji, kjer strnete in povzamete vaše ugotovitve. 

**Oddaja naloge:**

Poročilo o presoji, izpisi oziroma poročila uporabljenih orodij kot dokaz meritev ter celoten pogovor z agentom UI.


## Agent UI

Najprej bom poiskal Nalogo 7 in obstoječe poročilo. Iz specifikacije bom izbral po eno preprosto merljivo podkarakteristiko, izvedel meritve in pripravil dokazila za oddajo.

## Agent UI

Izbral sem M01 za funkcionalno popolnost, M05 za obnovitev poskusa in M07 za zmogljivost seznama kategorij. Prva metrika uporablja obstoječe teste, druga zahteva samo ponovno odprtje poskusa, tretja pa uporablja isti bralni endpoint in orodje kot Naloga 4. Docker trenutno ni dosegljiv, zato preverjam možnosti za zagon lokalnega okolja. Pri preverjanju prijave bom uporabil vodnik `firebase-auth-basics`.

## Agent UI

Pregled je potrdil vseh osem sklopov za M01. Za vsak sklop sem našel implementacijo in konkreten testni primer ter shranil izpis z vrsticami kode. Docker se je zagnal in pripravlja vsebnike za meritvi M05 in M07.

## Agent UI

Specifikacijo Naloge 7 sem zožil na tri izbrane metrike. Mejne vrednosti so povzete iz prvotne specifikacije. Za M05 je pripravljenih deset ločenih poskusov v Playwrightu, za M07 pa pet zaporednih stopenj po dve minuti.

## Agent UI

Prvi zagon se je ustavil pri prijavi, zato v njem ni bilo meritev M05 ali M07. Prijava je pri preverjanju uspela, ko je Playwright počakal na nalaganje prijavnega obrazca. Ta korak sem dodal v pripravo testa in znova zagnal meritvi.

## Agent UI

M05 je končan. Vseh deset poskusov se je obnovilo z istim shranjenim odgovorom. Najpočasnejša obnovitev je trajala 1,54 s, meja pa je 10 s. Zdaj teče meritev M07 z obremenitvijo seznama kategorij.

## Agent UI

Prvi dve stopnji M07, pri 8 in 9 zahtevah na sekundo, sta izpolnili kriterije. P95 je bil 547 oziroma 634 ms, pri obeh pa je meja 1500 ms. Preizkus se nadaljuje pri višjih stopnjah.

## Agent UI

Končane so štiri od petih stopenj M07. Tudi stopnji pri 10 in 11 zahtevah na sekundo sta izpolnili kriterije. Zadnja stopnja bo pokazala, ali jih doseže tudi 12 zahtev na sekundo, najvišja načrtovana obremenitev.

## Agent UI – končni odgovor

Uredil sem [specifikacijo Naloge 7](<C:/Users/Korisnik/Documents/Faks/2. letnik/Praktikum/Quizio-projekt/Praktikum/quizio/ZK_NALOGE/ZK_naloga7/omar/POROCILO.md>) in pripravil [poročilo o presoji za Nalogo 8](<C:/Users/Korisnik/Documents/Faks/2. letnik/Praktikum/Quizio-projekt/Praktikum/quizio/ZK_NALOGE/ZK_naloga8/omar/POROCILO.md>). Vse tri metrike so v preizkušenem obsegu dosegle kriterije.

| Karakteristika | Izbrana podkarakteristika | Rezultat |
|---|---|---|
| Functional suitability | Funkcionalna popolnost (M01) | 8 od 8 sklopov ima implementacijo in testni primer |
| Reliability | Obnovljivost (M05) | 10 od 10 uspešnih obnovitev, najdaljša 1,54 s |
| Performance efficiency | Zmogljivost (M07) | 12 zahtev/s na najvišji preizkušeni stopnji, p95 657,25 ms |

Po prvem zagonu sem prilagodil čakanje na prijavo v Playwrightu. Meritve sem izvedel po izvirnih mejnih vrednostih. V poročilu so povezani izpisi meritev, za oddajo pa je pripravljen tudi [celoten pogovor](<C:/Users/Korisnik/Documents/Faks/2. letnik/Praktikum/Quizio-projekt/Praktikum/quizio/ZK_NALOGE/ZK_naloga8/omar/POGOVOR.md>).
