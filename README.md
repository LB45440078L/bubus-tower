# Bubu's Tower

A small night-time platform game about a panda, five rotating towers and a rising sea.
**Play it here: <https://lb45440078l.github.io/bubus-tower/>**

Inspired by the 1987 classic *Nebulus* / *Tower Toppler*. Built with three.js, no build step.

## Play it on your computer

Double-click `play.bat` (needs Python), or run `python -m http.server 8000` here and open
<http://localhost:8000>. Opening `index.html` directly will not work: browsers block game files loaded that way.

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Move | arrows or A / D | stick or d-pad | left / right buttons |
| Jump (hold for higher) | Space, Z or K | A | JUMP |
| Hammer | X, J or F | X or B | BONK |
| Doors and lifts | up / W / E (down lowers a lift) | up or Y | up button |
| Pause, mute | Esc or P, M | Start | pause button |

## Saved progress

Towers, stars, pesos, volumes and the climb in progress, the boss crown are kept in the browser (`localStorage`, key `bubus-tower-v1`).
Nothing is sent anywhere. Another browser or device starts from zero, and clearing the site's data erases it.

## Put your own copy online with GitHub Pages

1. Create an empty repository on GitHub.
2. `git remote add origin <its address>` then `git push -u origin main`.
3. On GitHub: Settings > Pages > Deploy from a branch > `main`, folder `/ (root)`.

Netlify, Cloudflare Pages and itch.io also work: upload the folder as it is.

## Make it yours

- **Texts, the final message, Dudu's notes, lives:** `js/config.js`
- **The story:** the dialogue is `STORY` in `js/config.js`, what the actors do is `js/story.js`
- **The boss:** `js/boss.js` (rounds, speeds, piggies), `BOSS_PESOS` in `js/config.js`
- **Towers:** `js/levels.js`, written as a chain of jumps (`.p(gap, up, length, kind)`)
- **Pesos:** `js/config.js` (`LEVEL_PESOS`, `STAR_BONUS`, enemy rewards). Coin values are dealt out so each tower holds exactly that much
- **Music:** `js/songs.js`, one song per tower written as chords and notes, plus who plays what
- **Art:** edit the PNGs in `assets/`, or the scripts that make them:
  `tools/build_bubu.py` cuts the five Bubu strips into frames, `tools/build_art.py` draws the rest,
  `tools/build_font.py` makes the peso sign (`pip install pillow numpy scipy fonttools`)

After changing a tower, open <http://localhost:8000/tools/test.html>. It proves that every tower can be finished,
that all stars and coins can be reached, plays the best route against the real sea, stands Bubu on every
surface, plays an hour of random button mashing, lets a bot beat the boss, and checks the game rules and the songs.

## Code map

`world.js` simulation (no graphics) · `boss.js` King Poopington · `story.js` story scenes · `render.js` three.js scene and shaders · `ui.js` menus and HUD ·
`audio.js` sound effects and volume · `music.js` the band · `songs.js` the scores · `input.js` keyboard, touch, gamepad · `main.js` ties them together

## Credits

three.js (MIT) and the Jersey fonts (SIL Open Font License) are in `vendor/` with their licences.
The instruments in `assets/sounds/` are recordings from the FluidR3 GM soundfont by Frank Wen (CC BY 3.0),
packed by `tools/build_sounds.py`. Keep `CREDITS.txt` with them when you publish.
