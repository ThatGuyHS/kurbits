# Kurbits

A one-button browser game. A painted Dala horse gallops through Dalarna while the year goes by: midsummer, autumn, winter, spring.

![The title screen, an autumn run, the horse in full bloom in winter, and a high jump in spring](docs/seasons.jpg)

The look comes from *kurbits*, the folk painting from Dalarna that covers furniture, walls and wooden horses in oversized flowers.

## Play

**[Play it here](https://thatguyhs.github.io/kurbits/)**, or open `index.html` in a browser.

| Input | Action |
|---|---|
| Space, up arrow, W, click or tap | Jump. Hold for a higher jump |
| Down arrow or S | Drop back down faster |
| P or Esc | Pause |
| M | Sound on or off |

You start with three horseshoes, which are your lives. Ten apples make the horse bloom for seven seconds. A lucky horseshoe gives back a life. The season changes every 400 metres.

## How it's built

Plain JavaScript and Canvas 2D, with no libraries and no build step. There are no image or sound files: the horse, the landscape and the obstacles are drawn in code, and the sound is made with the Web Audio API. If your device can't keep up, the game lowers its resolution. It shows fewer particles if you have reduced motion turned on.

| File | What it does |
|---|---|
| `js/core.js` | Shared colours and drawing helpers |
| `js/game.js` | Game loop, controls, collisions, score |
| `js/horse.js` | The horse and its gaits |
| `js/world.js` | Sky, landscape and seasons |
| `js/props.js` | Obstacles, pickups and particles |
| `js/sound.js` | Sound |

The two typefaces, Grenze Gotisch and Alegreya Sans, load from Google Fonts.

## License

MIT
