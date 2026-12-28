# open-exercises-3d

**<!--n-->1500<!--/n--> gym exercises shown by a 3D mannequin you can turn with your finger. Working muscles light up. Free, MIT, works offline.**

**[Try the live demo](https://azaroual.github.io/open-exercises-3d/)** · [Lire en français](README.fr.md)

![A squat seen from all around, next to a pull-up, a cable crossover, a leg press and a shoulder press, all moving](docs/demo.gif)

- One engine and one mannequin for every exercise: same look everywhere, drawn live (the GIF above is only a preview).
- Turn it, zoom, pause, slow it down, scrub through the movement, highlight one muscle.
- Names and cues in **English and French**, muscles, equipment and a thumbnail for every exercise.
- Everything is made here: the body is computed from code, the movements are small text objects. No scan, no motion capture, no text, picture or animation taken from another exercise database.
- Small: about <!--mb-->16<!--/mb--> MB in all, of which about 3 MB for the player and the mannequin. No server, no account, no key.

## Try it

```
git clone https://github.com/azaroual/open-exercises-3d
cd open-exercises-3d
python3 -m http.server 8000
```
Open <http://localhost:8000/demo/>.

## Use it in a page

Copy the `dist/` folder to your site, then:

```html
<script type="module" src="dist/player.js"></script>
<exercise-3d exercise="barbell-squat" style="height:420px"></exercise-3d>
```

Or drive it yourself:

```js
import { createPlayer, byId, EXERCISES } from "./dist/player.js";

const player = await createPlayer(document.querySelector("canvas"), byId("dumbbell-curl"), { base: "dist/" });
player.playing = false;      // pause
player.speed = 0.4;          // slow motion
player.time = 0.5;           // 0…1 through the movement
player.look(90, 5);          // from the side (degrees)
player.focus("biceps");      // highlight one muscle; focus() to go back
player.load(byId("pull-up"));
player.destroy();
```

| File in `dist/` | What it is |
|---|---|
| `player.js` | the player, all the movements and three.js |
| `body.bin`, `parts.bin` | the mannequin (body, head, hands, shoes) |
| `catalog.json` | id, names, other names, area, equipment, muscles and cues of every exercise, to build a list without loading the 3D |
| `thumbs/<id>.webp` | one picture per exercise |

It needs a browser with WebGL 2 and JavaScript modules.

## What is covered

<!--table-->
| Area | Exercises |
|---|---|
| Arms | 264 |
| Legs | 192 |
| Back | 190 |
| Abs and core | 177 |
| Shoulders | 161 |
| Chest | 153 |
| Stretches | 105 |
| Full body | 61 |
| Cardio | 52 |
| Calves | 42 |
| Forearms | 35 |
| Glutes | 24 |
| Warm-up, lower body | 22 |
| Warm-up, upper body | 19 |
| Neck | 3 |
<!--/table-->

![A few exercises](docs/preview.webp)

Not covered yet: swimming, chains, most strongman events. Tell me in an issue if one is missing or looks wrong. Every movement goes through automatic checks (reach, floor, equipment, balance, wrists, forearms). They were then looked at one by one on still pictures, but never by a physiotherapist: **this shows how a movement goes, it is not medical or coaching advice.** If one looks wrong, open an issue with its id.

## Add or fix an exercise

An exercise is a start pose, an end pose, the equipment, the muscles and a few cues. No 3D software needed. See [CONTRIBUTING.md](CONTRIBUTING.md). You need [Deno](https://deno.com) and Google Chrome (for the pictures).

```
deno task check            # physical checks
deno task sheet out.png barbell-squat
deno task build            # makes dist/
```

## Licence

[MIT](LICENSE): use it, change it, sell what you build with it, just keep the licence notice. It contains three.js, also MIT: see [THIRD_PARTY.md](THIRD_PARTY.md).
