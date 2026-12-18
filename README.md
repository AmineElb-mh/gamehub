# GAME HUB

Een premium mobiele spelplatform met drie spellen: **Connect Four**, **Checkers** en **Imposter**.
Speel op één toestel (samen of door de telefoon door te geven) of **online**, waarbij iedereen op zijn eigen telefoon speelt.

Design: *Night Cabinet*, donker, rustig, met grote game-artwork en kleur die bij de spellen hoort.
UI gebouwd met [shadcn/ui](https://ui.shadcn.com) (Radix + Tailwind CSS v4), met een eigen donker thema in `src/index.css`.

## Snel starten

```bash
npm install
npm run dev        # open http://localhost:5173 (ook bereikbaar vanaf je telefoon in hetzelfde wifi-netwerk)
```

Productie-build: `npm run build` (de map `dist/` kan op elke statische host, ook GitHub Pages; de app gebruikt hash-routes).

## Spellen

| Spel | Spelers | Regels |
|---|---|---|
| Connect Four | 2 | Vier op een rij (horizontaal, verticaal, diagonaal). Volle bord = gelijkspel. |
| Checkers | 2 | Amerikaanse regels: slaan is verplicht, meervoudig slaan, dammen worden koning. Winnen als de tegenstander geen zetten meer heeft. 40 zetten elk zonder slaan = remise. |
| Imposter | 3–8 | Iedereen krijgt in het geheim hetzelfde woord, behalve één imposter (die alleen de categorie ziet). Discussie met timer, daarna stemmen. Gepakt: crew +1 elk. Ontsnapt: imposter +2. |

## Online spelen

* Kies een spel → **Online** → **Create a room**. Deel de 6-tekens code of de uitnodigingslink.
* Vrienden kiezen **Join** (of openen de link), vullen hun naam in en komen in de lobby.
* De host start het spel, kan spelers verwijderen en kiest bij Imposter de categorie en timer.
* De host is de scheidsrechter: elke zet wordt bij de host gecontroleerd, en bij Imposter krijgt elke speler alleen te zien wat hij mag zien.
* Valt een gast weg of herlaadt hij de pagina, dan kan hij terugkomen op dezelfde plek.

Online kamers verbinden toestellen rechtstreeks via WebRTC ([PeerJS](https://peerjs.com)). Er is geen eigen server of database nodig: voor het opzetten van de verbinding wordt standaard de gratis publieke PeerJS-server gebruikt. Wil je je eigen signaalserver, zie `.env.example` en `npm run peer`.

> Let op: in sommige netwerken (bijv. streng bedrijfs- of schoolnetwerk) kan een directe verbinding geblokkeerd zijn. Dan is een TURN-server nodig.

## Scripts

| Commando | Wat |
|---|---|
| `npm run dev` | Ontwikkelserver |
| `npm run build` | Type-check + productie-build |
| `npm test` | Unit tests (spelregels + online kamers) met Vitest |
| `npm run test:e2e` | Browsertests met Playwright: alle drie spellen lokaal én online met meerdere browsers (start zelf een lokale PeerJS-server). Eerste keer: `npx playwright install chromium` |
| `npm run peer` | Lokale PeerJS-signaalserver (poort 9000) |

## Structuur

```
src/
  games/            spelregels als pure state machines (+ tests) en hun schermen
    connectFour/ checkers/ imposter/
  net/              online kamers: host/gast-protocol, PeerJS-transport, in-memory transport voor tests
  session/          één interface voor lokaal en online spelen
  screens/          Home, spel-setup, lobby, kamers, instellingen, spelscherm
  components/ui/    shadcn/ui-componenten (button, input, switch, toggle-group, alert-dialog, …)
  components/       covers (SVG-artwork), navigatie, gedeelde onderdelen
  index.css         Tailwind + shadcn-thema
  styles/app.css    app- en spelstijlen (in de components-laag)
tests/              Playwright end-to-end tests
```

## Toegankelijkheid en mobiel

* Grote aanraakdoelen (min. 44 px), safe-area support voor iPhone, geen horizontaal scrollen.
* Werkt als app op het beginscherm (Delen → Zet op beginscherm).
* Respecteert *Beperk beweging*; in Instellingen kun je animaties ook zelf uit- of aanzetten.
* Geluid en trillen zijn aan/uit te zetten.

Nieuwe shadcn-componenten toevoegen: `npx shadcn@latest add <naam>` (zie `components.json`).
