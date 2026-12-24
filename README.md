# Snowsill

<img src="src/img/icon-192x192.png" alt="Snowsill" width="96">

[English](README.md) · [Русский](docs/README.ru.md) · [Español](docs/README.es.md)

![JavaScript vanilla](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Window WebGL](https://img.shields.io/badge/Window-WebGL-990000?logo=webgl&logoColor=white)
![Snow Canvas 2D](https://img.shields.io/badge/Snow-Canvas%202D-2f62ad)
[![Check](https://github.com/d9911/Snowsill/actions/workflows/check.yml/badge.svg)](https://github.com/d9911/Snowsill/actions/workflows/check.yml)

**Snow you can take in your hand.** It settles on forms, windows and letters of any web page; you can push it, roll it into balls, build snowmen and throw them. ⛄

**Live:** [snowsill.d9911.org](https://snowsill.d9911.org/)

![A hand rolls two snowballs, puts one on the other to make a snowman, and throws it away; then a tornado takes the rest](docs/demo.gif)

## Features

- Settles by itself on an open window, on marked elements, or on the only form of the page.
- Lies on letters by their real outline, not on a box around them.
- Moves under the mouse without a press: a ball grows in front of the pointer, the snow ahead slides like an avalanche, and the ball pushes the next one.
- Is made of grains with real mass: press and hold, and the grains fly to your hand and pack into a snowball. A broken ball turns into grains that lie down in the drift again.
- Rolls into balls. A press lifts a ball, moves it or throws it; on a phone a finger does all of it.
- Stacks: two or three balls make a snowman with a face that follows the pointer. Take off its head, or carry it by the body.
- Throws: a hard landing breaks a snowman, and a very hard one turns a ball back into snow.
- Every snowman is different: scarf, hat, eyes, twigs, mouth and buttons are random. The nose is always a carrot, and the eyes follow the pointer. A sleepy one wakes up when you come close.
- Snowballs have different patterns too: dents, a spiral, layers, a snowflake, stuck twigs.
- Letters have an inside too: put a ball into “C” or “e”.
- Four kinds of wind blow the snow off, from steady to a hurricane, and a tornado takes everything on its way.
- Builds snowmen by itself, between the smallest and the largest number you set.
- Never takes a press meant for a button, a link or a field.
- The page has sliders for the weather and gives you the code with the same settings.
- Four hours of the day, light and dark; the steamed-up window can be wiped with the pointer.
- Ten languages: English, Spanish, Portuguese, French, Italian, German, Polish, Ukrainian, Russian and Japanese. Every one has a giant word of its own.

## Screenshots

Ten languages, ten giant words. Here are eight of them:

![Ten languages, ten giant words. Here are eight of them](docs/languages.png)

| Every snowman is different | A tornado takes everything |
| --- | --- |
| ![Every snowman is different](docs/snowmen.png) | ![A tornado takes everything](docs/tornado.png) |

| Night | Dusk in Spanish |
| --- | --- |
| ![Night](docs/night.png) | ![Dusk in Spanish](docs/dusk.png) |

| Dawn in Russian | Day |
| --- | --- |
| ![Dawn in Russian](docs/dawn.png) | ![Day](docs/day.png) |

| Weather and code | Snow on a window | Phone |
| --- | --- | --- |
| ![Weather and code](docs/weather.png) | ![Snow on a window](docs/window.png) | <img src="docs/phone.png" alt="Phone" width="200"> |

## Use it on your page

Put one file, [snowsill.js](src/download/snowsill.js), next to your page:

```html
<script type="module">
  import { mount } from './snowsill.js';
  mount({ minSnowmen: 1, maxSnowmen: 4 });
</script>
```

Options and their default values:

| Option | Default | Meaning |
| --- | --- | --- |
| `target` | `null` | where the snow lies; found by itself when not set |
| `area` | `null` | element the snow falls in; the whole screen when not set |
| `density` | `1` | how many flakes |
| `speed` | `1` | how fast they fall |
| `wind` | `10` | px/s, minus is to the left |
| `windKind` | `'steady'` | `steady`, `gusty`, `drifting` (along the ground) or `hurricane` |
| `maxDepth` | `34` | px, the deepest snow |
| `startFill` | `0.4` | 0..1, snow that lies from the start |
| `growth` | `1` | how fast the snow piles up |
| `gravity` | `1` | weight of the snowballs |
| `throwPower` | `1.6` | how far the snowballs fly |
| `stickiness` | `1` | 0..2, how eagerly snow sticks to a ball |
| `snowmen` | `[{ at: 0.68, size: 58 }, { at: 0.86, size: 72 }]` | places on the ledge (0..1) and heights in px |
| `autoBuild` | `true` | snowmen build themselves |
| `minSnowmen` | `2` | this many appear as soon as there is enough snow |
| `maxSnowmen` | `3` | then new ones come up to this number |
| `buildEvery` | `20` | seconds between them |
| `interactive` | `true` | the snow can be pushed, rolled and thrown |
| `theme` | `'auto'` | `auto`, `dark` or `light`: background of the page |
| `zIndex` | `2147483000` | layer of the canvas |

`mount` returns an object with `set(options)`, `shake()`, `build()`, `tornado()`, `refresh()`, `stop()`, `start()` and `destroy()`. Mark an element with `data-snowsill` to put snow on it, with `data-snowsill="snow"` to do so without snowmen, or with `data-snowsill="text"` to put snow on the letters of one line.

## Run locally

This is a static site made of ES modules, so it needs an HTTP server. With Node.js 22 or later:

```bash
npm run dev      # Wrangler with the production headers
npm run build    # collects the published files in dist/
npm run check    # syntax, local file references, snowsill.js is up to date
npm test         # tests of the rules
npm run bundle   # rebuilds src/download/snowsill.js
```

Without Node.js, run `python3 -m http.server 8000` and open [http://localhost:8000](http://localhost:8000).

## Deployment

`npm run build` puts only the files of the site into `dist/`. Both hosts publish that folder.

**Cloudflare Pages**, the main address `snowsill.d9911.org`: **Workers & Pages** → create a Pages application → connect the repository.

| Setting | Value |
| --- | --- |
| Project name | `snowsill` |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |

After the first deployment open **Custom domains** → **Set up a custom domain** and enter `snowsill.d9911.org`. Do not create the CNAME record by hand first: Cloudflare adds it.

**GitHub Pages**, `d9911.github.io/Snowsill`: **Settings** → **Pages** → **Source: GitHub Actions**, then run the workflow **GitHub Pages** on the **Actions** tab. To publish on every push, add the repository variable `DEPLOY_GITHUB_PAGES` with the value `true`.

The canonical address stays `snowsill.d9911.org` on both hosts. If GitHub Pages is the only one, set the variable `SITE_URL` to `https://d9911.github.io/Snowsill/`. GitHub Pages does not read `_headers`, so the security headers work only on Cloudflare.

## Structure

```text
index.html                  markup and metadata
src/                        application code
  app/                      entry point that connects the features, global styles
  features/snow/            the snow itself: domain (drifts, grains, balls, builder) → ui (ledges, painter)
  features/window-pane/     WebGL town, steam and frost
  features/word/            the giant word
  features/weather/         sliders and the code
  features/hours/           hours of the day and their colours
  features/demo-window/     the window for the demonstration
  features/language/        translations
  features/design-prompt/   description of the design
  shared/                   scrollbar, storage, years
  download/                 the snow in one file, built by tools/bundle.mjs
  fonts/                    fonts (SIL OFL 1.1)
  img/                      icons
tools/                      bundle, published folder and icons
```

`domain` holds rules without browser APIs and is covered by tests. Features do not import each other; `src/app/main.js` connects them.

## Technologies

HTML, CSS, JavaScript, Canvas 2D, WebGL, Popover API.

## Author

Denis Gutsuliak ([d9911.org](https://d9911.org/)), 2026.

## License

The [LICENSE](LICENSE) file holds the text of GNU GPL v3 and the additional terms of the author: private use and learning are allowed; publishing and commercial use need written permission of the author.

The fonts Dela Gothic One and Onest are under the SIL Open Font License 1.1 (texts in [src/fonts](src/fonts)).
