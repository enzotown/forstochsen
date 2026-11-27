# Först och sen — lägg sagan i ordning

Kotten har tre bilder ur en liten saga. De ligger huller om buller i lådan; barnet drar dem till
plats 1, 2 och 3. När ordningen stämmer berättar Kotten hela sagan med tidsorden **först, sedan,
till slut**. Fyra sagor (Bullen, Katten i trädet, Snögubben, Kvällen), sedan fest där varje saga
kan höras igen.

Live: https://forstochsen.shipholm.dev

## Mekaniken

Tre kort, tre numrerade platser, en enda handling (dra eller tryck-tryck). Spelet kontrollerar
först när alla tre platser är fyllda:

- ligger allt rätt: en stjärna flyger till hyllan, sagan berättas och nästa saga kommer;
- något ligger fel: bara de korten åker tillbaka till lådan, de som ligger rätt får stanna, och
  efter två försök lyser plats 1. Ingen förlust, inga minuspoäng.

Rösten är Shipholms egna mp3-filer (`ljud/forstochsen-*.mp3`, röst `nst`, fart 0,9). Varje saga
ligger som en enda inspelad mening så att berättandet flyter; webbläsarens talsyntes är reserv om
en fil saknas.

## Filer

- `index.html` — skalet, en canvas
- `app.js` — allt: layout, pek, sagodata och de tolv bilderna ritade i canvas (100×100-rutor)
- `kotten.js` — maskoten (samma fil som i de andra spelen)
- `ljud/` — `roster.txt` (meningarna), `lines.js`, `rosten.js` och nio mp3
- `sw.js` — offline-cache, `manifest.webmanifest`, `icon-180.png`, `icon-512.png`
- `larare.html` — målgrupp, vad man tränar, Lgr22-koppling

## Vad det tränar

Händelser i tidsordning, tidsord (först/sedan/till slut), orsak–verkan mellan bilder, logiskt
tänkande och finmotorik. Se `larare.html`.

## Innehåll och AI

Sagornas text är skriven av modellen när spelet byggdes och ligger färdig i `app.js`. Inget skickas
till AI när barnet spelar, inget barns data lämnar enheten och barnet kan inte få ett oväntat svar.