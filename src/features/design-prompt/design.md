# Design: a winter window you can touch

Apply this design to the interface I describe next. If I have not described one yet, ask me what to build. Keep the existing behaviour and texts; change only the presentation. Source: https://snowsill.d9911.org/

## Idea

The first screen is a steamed-up window with a snowy town behind it, and one giant word stands on the glass. Snow is a material here, not decoration: it settles on the letters, on the form and on the sill, and the hand can push it, roll it into balls, stack them into snowmen and throw them. The hour of the day recolours everything at once.

## Colours

| Hour | ground | sheet | line | ink | dim | accent | on accent |
| --- | --- | --- | --- | --- | --- | --- | --- |
| dawn | `#f5e9ef` | `#fff8fa` | `#92758c` | `#2d1a38` | `#604b69` | `#a3255f` | `#ffffff` |
| day | `#e4f1f9` | `#f8fcff` | `#5f8099` | `#0b2438` | `#3a566b` | `#b8281c` | `#ffffff` |
| dusk | `#25133c` | `#351d52` | `#9a78b4` | `#fff3ee` | `#dcc3da` | `#ff9d6b` | `#2a0f14` |
| night | `#0d1733` | `#17244a` | `#6f82b5` | `#f3f6ff` | `#b9c5e4` | `#ffcf6b` | `#1b1404` |

The window uses upper sky, horizon, houses, lamps, steam:

- dawn `#8fb4e6 #ffc9bd #8b7da8 #fff0b0 #f7dfe4`
- day `#5aa6e0 #d3ecf8 #6b93b3 #eaf6ff #dceef8`
- dusk `#33205f #e8806f #28143f #ffd27a #8b5480`
- night `#0a1230 #35568f #0b1430 #ffc964 #3a5283`

Accent is for the giant word, the main button and short terms. Snow is white with a blue shade, `#ccd8e8` on a dark page and `#bdd3e8` with a `#7f9dbb` outline on a light one. A change of the hour takes 1.2s.

## Typography

- Dela Gothic One for the giant word, the name, titles and terms: its flat heavy tops hold the snow well. Onest for everything else. Both are SIL OFL; Dela Gothic One also has Japanese; host them with the project.
- The giant word fills the width of the page, at most 31% of the window height. Titles `clamp(1.7rem, 3.4vw, 2.9rem)`, terms 1.35rem, body 1.0625rem. Sentence case.

## Layout

- First screen: the name, the hours and the language on top; the giant word across the whole width; below it a short story on the left and a form on the right, up to 500px, with snowmen on its upper edge; a window sill closes the screen.
- Then four terms in a row, a sheet of sliders next to the code, and three rows where every upper line is a sill that catches snow.
- Sheets have a 14px radius, controls 6px. No cards for plain text.
- Footer: years on the left, the project icon in the centre, the author on the right.

- The language opens a small menu on a sheet; a snowball marks the chosen one.

## Window

- One WebGL fragment shader without libraries: sky, moon or low sun, stars, three rows of gabled houses with snow on the roofs and lit windows, steam, ferns of frost from the edges, and a fade into the ground colour under the texts.
- The pointer wipes the steam; clear glass is sharp, misted glass blurs everything. It mists over in about 9s.
- 24 frames a second, at most 1100px on the longer side, stopped off the screen. A slow device gets 720px, then 460px, then a still picture. Without WebGL a gradient stays.

## Snow

- A drift is a row of columns with its own limit, so it forms hills. Steep heaps slide. Letters catch snow by their real outline.
- The pointer needs no press to push: it cuts the snow down to its own height, a ball rolls ahead of it and grows, crumbs fly behind, and the rest is a heap that slides in front. A heap of any size keeps the same slope, like a pyramid. A press is for lifting and throwing.
- Loose snow is grains with an area. Near the hand they are pulled to the ball and pack into it; elsewhere they fall and join a drift. No snow is lost: a broken ball becomes grains.
- A ball takes the snow it rolls over, leaves a bare trail, rolls down heaps by itself, bounces a little and sinks a little. A flick kicks a snowman. A ball let go right above another one sticks to it: two or three make a snowman with arms, a scarf and a face that follows the pointer.
- A hard landing breaks a snowman into balls; a very hard one turns a ball back into snow.

- Every snowman has its own look: eyes, twigs, scarf, hat, mouth and buttons are random, and the hat never repeats the colour of the scarf. The nose is always a carrot. The eyes follow the pointer, and a sleepy snowman wakes up when it comes close. Snowballs get one of eight patterns that turn as they roll.
- Wind is steady, gusty, along the ground, or a hurricane that strips the ledges. A tornado is a whirl of thin ellipses and grains, narrow at the ground and wide at the top; it crosses the screen in 7s and leaves nothing.

## Scrollbar

A snowball rolls down a thin line and grows from 16px to 40px towards the end of the page. The native scrollbar is hidden only for a mouse; a phone keeps its own one.

## Accessibility

- Text contrast of at least 4.5:1 at every hour, outlines of controls 3:1, targets of 44px, visible focus.
- The snow, the window and the giant word are hidden from assistive technology. Snow never takes a press meant for a button, a link or a field, and everything the page does also has a button.
- With reduced motion nothing falls and the window stands still; the snow and the snowmen are already there.
