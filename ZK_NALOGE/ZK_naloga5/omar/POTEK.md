# Potek avtomatiziranih funkcionalnih testov

V tej datoteki opisujem, kako se izvede vsak moj avtomatizirani funkcionalni test. Vsi testi so zapisani v `testing/functional_testing/omar/scenarios.spec.ts` in se izvajajo z orodjem Playwright v brskalniku Chromium brez grafičnega vmesnika.

## Skupna priprava

Pred začetkom testov Playwright preveri, ali so nastavljene vse potrebne spremenljivke okolja in ali so na voljo namenski testni računi. Testi uporabljajo tri ločene račune:

- administratorja;
- navadnega uporabnika A;
- navadnega uporabnika B.

Vsak test odpre ločene brskalniške kontekste. Tako so prijavne seje uporabnikov med seboj popolnoma ločene, podobno kot če bi aplikacijo hkrati uporabljali v več različnih brskalnikih.

Administrator na začetku vsakega testa ustvari nov kviz s predpono `N5-Omar`. Zaradi tega test ni odvisen od podatkov, ki so že v bazi. Ne glede na to, ali test uspe ali pade, se v bloku `finally` testni kviz na koncu arhivira, brskalniški konteksti pa se zaprejo.

## OMR-FT-01 – preverjanje pravic za objavo kviza

Namen testa je preveriti, da navadni uporabnik ne more dostopati do administracije ali objaviti kviza, administrator pa ga lahko objavi.

Potek testa:

1. Odprem dva ločena brskalniška konteksta: enega za administratorja in enega za navadnega uporabnika A.
2. V prvem kontekstu se prijavim kot administrator, v drugem pa kot navadni uporabnik.
3. Administrator ustvari nov kviz, ki je najprej shranjen kot osnutek.
4. Navadni uporabnik poskusi odpreti pot `/admin`.
5. Preverim, da ga aplikacija preusmeri na `/login?reason=unauthorized`. S tem potrdim zaščito administrativnega uporabniškega vmesnika.
6. Navadni uporabnik nato neposredno pošlje zahtevo `PATCH` na BFF API za objavo istega kviza.
7. Preverim, da strežnik vrne status `403 Forbidden`. Tako preverim tudi zaščito na strežniški strani, ne samo skritega uporabniškega vmesnika.
8. Administrator prek API-ja prebere kviz in preverim, da je `publish_date` še vedno prazen. To dokazuje, da neuspešen poskus navadnega uporabnika ni spremenil osnutka.
9. Administrator objavi isti kviz.
10. Kviz ponovno preberem in preverim, da `publish_date` sedaj vsebuje datum objave.
11. Ob uspehu Playwright shrani posnetek zaslona `OMR-FT-01-pass`.
12. Na koncu arhiviram testni kviz in zaprem oba brskalniška konteksta.

### Pričakovani rezultat

Navadni uporabnik ne sme odpreti administrativne strani, zato pričakujem preusmeritev na `/login?reason=unauthorized`. Njegova neposredna zahteva za objavo kviza mora vrniti status `403 Forbidden`, kviz pa mora ostati neobjavljen. Ko isti kviz objavi administrator, pričakujem uspešno objavo in izpolnjeno vrednost `publish_date`.

Test je uspešen samo, če navadni uporabnik dobi pričakovano preusmeritev in odgovor `403`, kviz po njegovem poskusu ostane osnutek, administrator pa ga lahko uspešno objavi.

## OMR-FT-02 – samodejni zaključek po izteku časa

Namen testa je preveriti, da se časovno omejen poskus po 60 sekundah samodejno zaključi in da po zaključku ni več mogoče oddati odgovora.

Potek testa:

1. Odprem ločena brskalniška konteksta za administratorja in navadnega uporabnika A.
2. Oba uporabnika prijavim v aplikacijo.
3. Administrator ustvari kviz z dvema vprašanjema in časovno omejitvijo ene minute.
4. Administrator kviz objavi.
5. Navadni uporabnik odpre kviz in začne nov poskus.
6. Pri prvem vprašanju izbere pravilen odgovor `4` in klikne gumb `Next`.
7. Preverim, da se prikaže drugo vprašanje z naslovom `Glavno mesto Slovenije?`.
8. Drugega vprašanja ne odgovorim. Test počaka na resnični iztek 60-sekundne omejitve.
9. Največ 75 sekund čakam, da aplikacija uporabnika samodejno preusmeri na stran `/attempts/{id}/result`.
10. Na strani rezultata preverim naslov `Quiz completed.` in rezultat `2/5`. Uporabnik je pravilno odgovoril samo na prvo od dveh vprašanj.
11. Prek API-ja preberem končan poskus in preverim, da je zabeleženi čas `60` sekund ter da je shranjen samo en odgovor.
12. Po zaključku poskusa poskusim prek zahteve `PATCH` naknadno poslati pravilen odgovor `Ljubljana` za drugo vprašanje.
13. Preverim, da strežnik zahtevo zavrne s statusom `409 Conflict` in napako `attempt_finished`.
14. Ob uspehu Playwright shrani posnetek zaslona `OMR-FT-02-pass`.
15. Na koncu arhiviram testni kviz in zaprem oba brskalniška konteksta.

### Pričakovani rezultat

Po 60 sekundah pričakujem, da aplikacija samodejno zaključi poskus in uporabnika preusmeri na stran z rezultatom. Ker je odgovoril pravilno samo na prvo vprašanje, mora biti rezultat `2/5`, shranjen pa mora biti samo en odgovor. Vsak odgovor, poslan po zaključku, mora strežnik zavrniti s statusom `409 Conflict` in napako `attempt_finished`.

Test je uspešen samo, če se poskus samodejno zaključi po eni minuti, prikaže pričakovani rezultat `2/5` in strežnik zavrne prepozen odgovor.

## OMR-FT-03 – sprotna posodobitev lestvice prek SSE

Namen testa je preveriti, da se lestvica po zaključku kviza drugega uporabnika posodobi prek povezave SSE, brez ročne osvežitve strani ali ponovne navigacije.

Potek testa:

1. Odprem tri ločene brskalniške kontekste: za administratorja, uporabnika A, ki opazuje lestvico, in uporabnika B, ki rešuje kviz.
2. V vsakem kontekstu prijavim ustreznega uporabnika.
3. Administrator ustvari in objavi nov kviz.
4. Uporabnik A odpre stran z lestvico tega kviza.
5. Prestrezem odgovor za pot `/leaderboard/stream` in preverim, da je bila SSE-povezava uspešno vzpostavljena s statusom `200`.
6. Preverim, da prazna lestvica najprej prikazuje besedilo `No one has completed this quiz yet.`.
7. Začnem šteti vse nadaljnje navigacije glavnega okvirja strani uporabnika A. Tako lahko na koncu dokažem, da se stran ni osvežila ali ponovno naložila.
8. Uporabnik B začne isti kviz.
9. Na prvem vprašanju izbere pravilen odgovor `4` in nadaljuje na drugo vprašanje.
10. Na drugem vprašanju izbere pravilen odgovor `Ljubljana` in klikne `Submit`.
11. Preverim, da zahteva za zaključek poskusa vrne status `200` in da je uporabnik B preusmerjen na stran z rezultatom.
12. Na še vedno odprti strani uporabnika A največ 15 sekund čakam, da se na lestvici pojavi vrstica z imenom uporabnika B.
13. V tej vrstici preverim rezultat `5/5 pts`.
14. Preverim, da je števec navigacij glavnega okvirja še vedno `0`. To dokazuje, da se je lestvica posodobila prek SSE in ne zaradi osvežitve strani.
15. Ob uspehu Playwright shrani posnetek zaslona `OMR-FT-03-pass`.
16. Na koncu arhiviram testni kviz in zaprem vse tri brskalniške kontekste.

### Pričakovani rezultat

Pričakujem, da se SSE-povezava vzpostavi s statusom `200`. Ko uporabnik B pravilno reši in odda kviz, se mora na že odprti lestvici uporabnika A samodejno pojaviti njegovo ime in rezultat `5/5 pts`. Stran uporabnika A se pri tem ne sme osvežiti ali ponovno naložiti, zato mora število navigacij glavnega okvirja ostati `0`.

Test je uspešen samo, če je SSE-povezava vzpostavljena, se uporabnik B s pričakovanim rezultatom `5/5` samodejno pojavi na lestvici uporabnika A in med čakanjem ne pride do navigacije ali osvežitve strani.

## Preverjanje z namerno napako

Za dokaz, da test zazna napako, sem začasno spremenil pogoj za samodejni zaključek poskusa v komponenti `AttemptPlayer.tsx`. Pogoj `timeLeftSeconds === 0` sem spremenil v `timeLeftSeconds < 0`.

Ker aplikacija preostali čas omeji najmanj na nič, spremenjeni pogoj nikoli ni postal resničen. OMR-FT-02 je zato pravilno padel: po izteku časa je uporabnik ostal na strani poskusa namesto preusmeritve na stran z rezultatom. Po tem preverjanju sem napako odstranil, obnovil pravilen pogoj in ponovno uspešno izvedel vse tri teste.

## Zagon testov

V korenu repozitorija najprej zaženem aplikacijo:

```powershell
docker compose up --build -d --wait
```

Nato se premaknem v mapo za funkcionalne teste in zaženem vse tri teste:

```powershell
cd testing/functional_testing
npx.cmd playwright test --config omar/playwright.config.ts
```

Posamezen test lahko zaženem z možnostjo `--grep`, na primer:

```powershell
npx.cmd playwright test --config omar/playwright.config.ts --grep "OMR-FT-02"
```

HTML-poročilo po izvedbi odprem z ukazom:

```powershell
npx.cmd playwright show-report omar/playwright-report
```
