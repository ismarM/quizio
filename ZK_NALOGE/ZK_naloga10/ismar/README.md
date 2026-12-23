# Naloga 10 – SonarQube v GitHub Actions

Ismar · Quizio

V [obstoječi CI](../../../.github/workflows/ci.yml) sem vključil SonarQube Community Build. Prilagodil sem [Patrikovo konfiguracijo](https://github.com/ismarM/quizio/tree/ZK_naloga10_Patrik). Vsak push na katerokoli vejo sproži analizo. Pri zahtevkih za združitev v main ali master se preveri še rezultat združitve. Obstoječa posla za frontend in backend ohranita prejšnji obseg samodejnih zagonov.

Vsak zagon ima začasen strežnik in svoj žeton. Zgodovina na strežniku se izgubi, zato CI shrani povzetek in artefakt sonarqube-report. [Nastavitve](../../../sonar-project.properties) vključujejo Go in TypeScript, ločijo teste ter izključujejo generirano kodo in namerne napake iz Naloge 2. Analiza teče neodvisno od testov in ne uvaža pokritosti.

Ker je vsaka analiza prva, quality gate preveri celotno analizirano kodo. Zahteva oceno A za varnost in vzdrževalnost, vsaj C za zanesljivost ter največ 10 % podvojenih vrstic. To so projektni pragovi. Če pogoj pade, se posel konča z napako, izvoz rezultatov pa se vseeno izvede.

## Prikaz na vajah

V GitHub Actions odpri CI za vejo t3/sonarqube-ismar. Pokaži dogodek push, korak SonarQube scan, tabelo pogojev v povzetku in datoteke JSON v artefaktu. Seznam težav vsebuje prvih 500 zadetkov. Za varnostne točke je prikazano skupno število.
