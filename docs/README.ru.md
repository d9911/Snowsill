# Snowsill

<img src="../src/img/icon-192x192.png" alt="Snowsill" width="96">

[English](../README.md) · [Русский](README.ru.md) · [Español](README.es.md)

![JavaScript vanilla](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![Window WebGL](https://img.shields.io/badge/Window-WebGL-990000?logo=webgl&logoColor=white)
![Snow Canvas 2D](https://img.shields.io/badge/Snow-Canvas%202D-2f62ad)
[![Check](https://github.com/d9911/Snowsill/actions/workflows/check.yml/badge.svg)](https://github.com/d9911/Snowsill/actions/workflows/check.yml)

**Снег, который можно взять в руки.** Он ложится на формы, окна и буквы любой страницы; его можно толкать, скатывать в комья, лепить снеговиков и бросать. ⛄

**Сайт:** [snowsill.d9911.org](https://snowsill.d9911.org/)

![Рука скатывает два кома, ставит один на другой, получается снеговик, и бросает его](demo.gif)

## Возможности

- Сам ложится на открытое окно, на отмеченные элементы или на единственную форму страницы.
- Лежит на буквах по их настоящему контуру, а не на рамке вокруг них.
- Собирается перед мышкой и падает с края.
- Состоит из крупинок с настоящей массой: нажмите и держите, и они слетятся к руке и слипнутся в снежок. Разбитый ком рассыпается на крупинки, и они снова ложатся в сугроб.
- Скатывается в ком: нажмите на снег и ведите. Ком растёт и оставляет голую полосу.
- Ставится один на другой: из двух или трёх комьев получается снеговик, который следит за курсором. Можно снять голову или нести его за туловище.
- Бросается: от сильного удара снеговик разваливается, а от очень сильного ком снова становится снегом.
- Сам строит снеговиков в пределах минимума и максимума, которые вы задали.
- Не перехватывает нажатия на кнопки, ссылки и поля.
- На странице есть ползунки погоды и код с теми же настройками.
- Четыре времени суток, светлые и тёмные; запотевшее окно протирается курсором.
- Английский, русский и испанский языки.

## Скриншоты

| Ночь | Сумерки, испанский |
| --- | --- |
| ![Ночь](night.png) | ![Сумерки, испанский](dusk.png) |

| Рассвет, русский | День |
| --- | --- |
| ![Рассвет, русский](dawn.png) | ![День](day.png) |

| Погода и код | Снег на окне | Телефон |
| --- | --- | --- |
| ![Погода и код](weather.png) | ![Снег на окне](window.png) | <img src="phone.png" alt="Телефон" width="200"> |

## Как поставить на свою страницу

Положите рядом со страницей один файл, [snowsill.js](../src/download/snowsill.js):

```html
<script type="module">
  import { mount } from './snowsill.js';
  mount({ minSnowmen: 1, maxSnowmen: 4 });
</script>
```

Настройки и их значения по умолчанию:

| Настройка | По умолчанию | Что значит |
| --- | --- | --- |
| `target` | `null` | куда ложится снег; если не задано, место находится само |
| `area` | `null` | элемент, внутри которого идёт снег; если не задано, весь экран |
| `density` | `1` | сколько снежинок |
| `speed` | `1` | как быстро они падают |
| `wind` | `10` | px/с, минус — влево |
| `maxDepth` | `34` | px, самый глубокий снег |
| `startFill` | `0.4` | 0..1, сколько снега лежит сразу |
| `growth` | `1` | как быстро растёт сугроб |
| `gravity` | `1` | вес снежных комьев |
| `snowmen` | `[{ at: 0.68, size: 58 }, { at: 0.86, size: 72 }]` | места на кромке (0..1) и высота в px |
| `autoBuild` | `true` | снеговики строятся сами |
| `minSnowmen` | `2` | столько появится, как только хватит снега |
| `maxSnowmen` | `3` | потом новые добавляются до этого числа |
| `buildEvery` | `20` | секунды между ними |
| `interactive` | `true` | снег можно толкать, катать и бросать |
| `theme` | `'auto'` | `auto`, `dark` или `light`: фон страницы |
| `zIndex` | `2147483000` | слой холста |

`mount` возвращает объект с методами `set(options)`, `shake()`, `build()`, `refresh()`, `stop()`, `start()` и `destroy()`. Атрибут `data-snowsill` кладёт снег на элемент, `data-snowsill="snow"` делает то же без снеговиков, а `data-snowsill="text"` кладёт снег на буквы одной строки.

## Локальный запуск

Это статический сайт из ES-модулей, поэтому ему нужен HTTP-сервер. С Node.js 22 или новее:

```bash
npm run dev      # Wrangler с боевыми заголовками
npm run build    # собирает публикуемые файлы в dist/
npm run check    # синтаксис, ссылки на файлы, свежесть snowsill.js
npm test         # тесты правил
npm run bundle   # пересобирает src/download/snowsill.js
```

Без Node.js запустите `python3 -m http.server 8000` и откройте [http://localhost:8000](http://localhost:8000).

## Публикация

`npm run build` кладёт в `dist/` только файлы сайта. Эту папку публикуют обе площадки.

**Cloudflare Pages**, основной адрес `snowsill.d9911.org`: **Workers & Pages** → создать приложение Pages → подключить репозиторий.

| Настройка | Значение |
| --- | --- |
| Project name | `snowsill` |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |

После первой публикации откройте **Custom domains** → **Set up a custom domain** и введите `snowsill.d9911.org`. Не создавайте запись CNAME заранее вручную: её добавит Cloudflare.

**GitHub Pages**, `d9911.github.io/Snowsill`: **Settings** → **Pages** → **Source: GitHub Actions**, затем запустите процесс **GitHub Pages** на вкладке **Actions**. Чтобы сайт публиковался при каждом пуше, добавьте переменную репозитория `DEPLOY_GITHUB_PAGES` со значением `true`.

Основным адресом на обеих площадках остаётся `snowsill.d9911.org`. Если нужен только GitHub Pages, задайте переменную `SITE_URL` со значением `https://d9911.github.io/Snowsill/`. GitHub Pages не читает `_headers`, поэтому заголовки безопасности работают только на Cloudflare.

## Структура

```text
index.html                  разметка и метаданные
src/                        код сайта
  app/                      точка входа, которая соединяет функции, и общие стили
  features/snow/            сам снег: domain (сугробы, крупинки, комья, строитель) → ui (кромки, рисование)
  features/window-pane/     городок на WebGL, пар и иней
  features/word/            огромное слово
  features/weather/         ползунки и код
  features/hours/           время суток и его цвета
  features/demo-window/     окно для показа
  features/language/        переводы
  features/design-prompt/   описание дизайна
  shared/                   полоса прокрутки, хранилище, годы
  download/                 снег одним файлом, его собирает tools/bundle.mjs
  fonts/                    шрифты (SIL OFL 1.1)
  img/                      иконки
tools/                      сборка файла, папки для публикации и иконок
```

В `domain` лежат правила без API браузера, их проверяют тесты. Функции не импортируют друг друга, их соединяет `src/app/main.js`.

## Технологии

HTML, CSS, JavaScript, Canvas 2D, WebGL, Popover API.

## Автор

Denis Gutsuliak ([d9911.org](https://d9911.org/)), 2026.

## Лицензия

В файле [LICENSE](../LICENSE) лежат текст GNU GPL v3 и дополнительные условия автора: личное использование и обучение разрешены, для публикации и коммерческого использования нужно письменное разрешение автора.

Шрифты Dela Gothic One и Onest распространяются по SIL Open Font License 1.1 (тексты в [src/fonts](../src/fonts)).
