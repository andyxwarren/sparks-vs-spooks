# Sparks vs Spooks
A cartoon tower defence game for the browser, on tablets and on phones held either way up. Two kid inventors and a robot dog defend a village, a graveyard and a mansion from some very silly spooks. No adverts, no purchases, no accounts. Progress stays on the device.

Open `index.html` through any web server, for example `python3 -m http.server`.

- `js/data.js` holds every number: spooks, towers, powers, shop, levels. Start here to change how the game plays.
- `js/maps.js` holds the path and build spots of each map.
- `js/game.js` is the rules, `js/art.js` brings the paintings to life, `js/ui.js` is the menus, `js/save.js` the saved games, `js/sound.js` the sounds, `js/update.js` new versions and playing offline.

Drawn with [PixiJS](https://pixijs.com) (MIT licence, see `pixi-LICENSE.txt`). The font is Baloo 2 (SIL Open Font Licence).
