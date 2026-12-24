# Snowsill

<img src="../src/img/icon-192x192.png" alt="Snowsill" width="96">

[English](../README.md) · [Русский](README.ru.md) · [Español](README.es.md)

![JavaScript vanilla](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Window WebGL](https://img.shields.io/badge/Window-WebGL-990000?logo=webgl&logoColor=white)
![Snow Canvas 2D](https://img.shields.io/badge/Snow-Canvas%202D-2f62ad)
[![Check](https://github.com/d9911/Snowsill/actions/workflows/check.yml/badge.svg)](https://github.com/d9911/Snowsill/actions/workflows/check.yml)

**Nieve que puedes coger con la mano.** Se posa en formularios, ventanas y letras de cualquier página; puedes empujarla, hacer bolas, montar muñecos y lanzarlos. ⛄

**Sitio:** [snowsill.d9911.org](https://snowsill.d9911.org/)

![Una mano hace dos bolas de nieve, pone una sobre otra, sale un muñeco y lo lanza; después un tornado se lleva el resto](demo.gif)

## Funciones

- Se posa sola en una ventana abierta, en los elementos marcados o en el único formulario de la página.
- Cae sobre las letras según su contorno real, no sobre un recuadro.
- Se mueve con el ratón sin pulsar: delante crece una bola, la nieve se desliza como un alud y la bola empuja a la siguiente.
- Está hecha de granos con masa real: mantén pulsado y volarán a tu mano para formar una bola. Una bola rota se deshace en granos que vuelven al montón.
- Se hace bola. Al pulsar levantas la bola, la mueves o la lanzas; en el teléfono todo se hace con el dedo.
- Se apila: dos o tres bolas forman un muñeco que sigue el puntero con la mirada. Puedes quitarle la cabeza o llevarlo por el cuerpo.
- Se lanza: un golpe fuerte rompe el muñeco y uno muy fuerte convierte la bola otra vez en nieve.
- Todos los muñecos son distintos: la bufanda, el gorro, los ojos, las ramas, la boca y los botones salen al azar. La nariz siempre es una zanahoria y los ojos siguen el puntero. El dormilón se despierta cuando te acercas.
- Las bolas también tienen dibujos distintos: hoyos, espiral, capas, un copo, ramitas pegadas.
- Las letras también tienen interior: mete una bola en la «C» o la «e».
- Cuatro tipos de viento se llevan la nieve, del constante al huracán, y un tornado lo arrasa todo a su paso.
- Hace muñecos sola, entre el mínimo y el máximo que elijas.
- Nunca se queda con una pulsación destinada a un botón, un enlace o un campo.
- La página tiene controles del tiempo y te da el código con los mismos valores.
- Cuatro horas del día, claras y oscuras; el cristal empañado se limpia con el puntero.
- Diez idiomas: inglés, español, portugués, francés, italiano, alemán, polaco, ucraniano, ruso y japonés. Cada uno tiene su propia palabra gigante.

## Capturas

Diez idiomas, diez palabras gigantes. Aquí hay ocho:

![Diez idiomas, diez palabras gigantes. Aquí hay ocho](languages.png)

| Cada muñeco es distinto | El tornado lo arrasa todo |
| --- | --- |
| ![Cada muñeco es distinto](snowmen.png) | ![El tornado lo arrasa todo](tornado.png) |

| Noche | Ocaso, en español |
| --- | --- |
| ![Noche](night.png) | ![Ocaso, en español](dusk.png) |

| Alba, en ruso | Día |
| --- | --- |
| ![Alba, en ruso](dawn.png) | ![Día](day.png) |

| Tiempo y código | Nieve en una ventana | Teléfono |
| --- | --- | --- |
| ![Tiempo y código](weather.png) | ![Nieve en una ventana](window.png) | <img src="phone.png" alt="Teléfono" width="200"> |

## Úsala en tu página

Pon un solo archivo, [snowsill.js](../src/download/snowsill.js), junto a tu página:

```html
<script type="module">
  import { mount } from './snowsill.js';
  mount({ minSnowmen: 1, maxSnowmen: 4 });
</script>
```

Opciones y sus valores por defecto:

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `target` | `null` | dónde se posa la nieve; si no se indica, lo encuentra sola |
| `area` | `null` | elemento dentro del que nieva; si no se indica, toda la pantalla |
| `density` | `1` | cuántos copos |
| `speed` | `1` | a qué velocidad caen |
| `wind` | `10` | px/s, negativo hacia la izquierda |
| `windKind` | `'steady'` | `steady` (constante), `gusty` (a ráfagas), `drifting` (a ras de suelo) o `hurricane` (huracán) |
| `maxDepth` | `34` | px, el grosor máximo |
| `startFill` | `0.4` | 0..1, nieve que hay desde el principio |
| `growth` | `1` | a qué ritmo crece la nieve |
| `gravity` | `1` | peso de las bolas |
| `throwPower` | `1.6` | hasta dónde vuelan las bolas |
| `stickiness` | `1` | 0..2, cuánto se pega la nieve a la bola |
| `snowmen` | `[{ at: 0.68, size: 58 }, { at: 0.86, size: 72 }]` | lugares en el borde (0..1) y alturas en px |
| `autoBuild` | `true` | los muñecos se hacen solos |
| `minSnowmen` | `2` | aparecen tantos en cuanto hay nieve suficiente |
| `maxSnowmen` | `3` | después llegan otros hasta este número |
| `buildEvery` | `20` | segundos entre ellos |
| `interactive` | `true` | la nieve se puede empujar, rodar y lanzar |
| `theme` | `'auto'` | `auto`, `dark` o `light`: fondo de la página |
| `zIndex` | `2147483000` | capa del lienzo |

`mount` devuelve un objeto con `set(options)`, `shake()`, `build()`, `tornado()`, `refresh()`, `stop()`, `start()` y `destroy()`. Marca un elemento con `data-snowsill` para ponerle nieve, con `data-snowsill="snow"` para hacerlo sin muñecos o con `data-snowsill="text"` para poner nieve en las letras de una línea.

## Ejecutar en local

Es un sitio estático de módulos ES, así que necesita un servidor HTTP. Con Node.js 22 o posterior:

```bash
npm run dev      # Wrangler con las cabeceras de producción
npm run build    # reúne los archivos publicados en dist/
npm run check    # sintaxis, archivos locales y snowsill.js al día
npm test         # pruebas de las reglas
npm run bundle   # vuelve a crear src/download/snowsill.js
```

Sin Node.js, ejecuta `python3 -m http.server 8000` y abre [http://localhost:8000](http://localhost:8000).

## Publicación

`npm run build` pone en `dist/` solo los archivos del sitio. Ambos servicios publican esa carpeta.

**Cloudflare Pages**, la dirección principal `snowsill.d9911.org`: **Workers & Pages** → crear una aplicación de Pages → conectar el repositorio.

| Ajuste | Valor |
| --- | --- |
| Project name | `snowsill` |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |

Tras la primera publicación abre **Custom domains** → **Set up a custom domain** e introduce `snowsill.d9911.org`. No crees antes el registro CNAME a mano: lo añade Cloudflare.

**GitHub Pages**, `d9911.github.io/Snowsill`: **Settings** → **Pages** → **Source: GitHub Actions**, y después ejecuta el proceso **GitHub Pages** en la pestaña **Actions**. Para publicar con cada push, añade la variable del repositorio `DEPLOY_GITHUB_PAGES` con el valor `true`.

La dirección principal sigue siendo `snowsill.d9911.org` en ambos servicios. Si solo usas GitHub Pages, da a la variable `SITE_URL` el valor `https://d9911.github.io/Snowsill/`. GitHub Pages no lee `_headers`, así que las cabeceras de seguridad funcionan solo en Cloudflare.

## Estructura

```text
index.html                  marcado y metadatos
src/                        código del sitio
  app/                      punto de entrada que conecta las funciones y estilos globales
  features/snow/            la nieve: domain (montones, granos, bolas, constructor) → ui (bordes, dibujo)
  features/window-pane/     pueblo en WebGL, vaho y escarcha
  features/word/            la palabra gigante
  features/weather/         controles y código
  features/hours/           horas del día y sus colores
  features/demo-window/     la ventana de muestra
  features/language/        traducciones
  features/design-prompt/   descripción del diseño
  shared/                   barra de desplazamiento, almacenamiento, años
  download/                 la nieve en un archivo, creado por tools/bundle.mjs
  fonts/                    fuentes (SIL OFL 1.1)
  img/                      iconos
tools/                      archivo único, carpeta publicada e iconos
```

`domain` contiene reglas sin API del navegador y tiene pruebas. Las funciones no se importan entre sí; las conecta `src/app/main.js`.

## Tecnologías

HTML, CSS, JavaScript, Canvas 2D, WebGL, Popover API.

## Autor

Denis Gutsuliak ([d9911.org](https://d9911.org/)), 2026.

## Licencia

El archivo [LICENSE](../LICENSE) contiene el texto de GNU GPL v3 y las condiciones adicionales del autor: se permiten el uso privado y el aprendizaje; para publicar o usar con fines comerciales hace falta el permiso escrito del autor.

Las fuentes Dela Gothic One y Onest tienen la SIL Open Font License 1.1 (textos en [src/fonts](../src/fonts)).
