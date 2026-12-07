# Visual debugging of viewmodels

Lessons from the weapon-switching mission (WP04, the P-12 pistol). It took seven owner-review cycles
before the pistol was right. Most of those cycles were lost to reasoning about the model from its code
and its numbers. What fixed things every time was rendering the real game and looking at it. Use this
method for any viewmodel, hand pose or weapon model work.

## Rules

1. **Look, don't reason.** A model that is correct on paper can still be wrong on screen. Render the
   real game in a real browser and look at the picture before you call anything fixed.
2. **Get a reference and measure it.** When the owner gives a reference image, measure it in pixels
   (lengths, heights, angles, where parts sit) and map it onto a part that must not move. For the
   pistol that part was the slide: its length, its top and its sights. Matching shape against the
   reference works. Tuning by eye does not.
3. **Compare with the game's own sibling.** The rifle already looks right. When a pistol value looks
   odd, check the rifle's value for the same thing. Three of the defects were pistol values far from
   the rifle's for no reason:
   - idle yaw: 0.62 rad on the pistol, 0.085 rad on the rifle
   - forearm directions: straight down on the pistol, back toward the camera on the rifle
   - forearm length: 0.12 m on the pistol, 0.36 m on the rifle
4. **Diagnostic colours find geometry; native captures are the evidence.** The game's materials are
   dark enough to hide whole defects. That is how a void above the grip survived three cycles. To find
   such defects, recolour the parts with flat colours *in the browser only*, never in the source.
   Captures you show the owner as proof are unbrightened, unmagnified and at native exposure.
5. **Isolate, then put it back in hand.** Look at the model on its own from the side, rear and top,
   with the hands hidden. Then look at it in the hands, from both sides. Only then look at it in game
   at hip, at aim and while it animates.
6. **Check every frame of every animation, at several screen sizes.** A defect that shows only during a
   reload, or only on a larger screen, is still a defect. Capture the reload as a sequence and lay the
   frames out in a grid. Repeat at 1280×720, 2560×1440 and 3440×1440 (ultrawide).
7. **Measure the live scene, not a copy of the maths.** A probe that recomputes the pose by itself
   cannot see your edit: it returned byte-identical numbers after a fix. Read positions and bounds from
   the running scene instead. If you write ray/triangle code, test it against `THREE.Raycaster` first.
   Two reviewers shipped Möller–Trumbore code with a determinant bug.
8. **Show the owner what you see.** Put the captures side by side with the reference on one local page
   (`python3 -m http.server`) and give the owner the URL. File paths are no use to them.

## Three.js traps that caused real defects

- **A group's `scale` scales its children, never its own `position`.** When a hand group was scaled
  to 0.55, offsets written in hand space had to be multiplied by the same factor. One offset was
  missed, and the fist slid off the grip.
- **Hand-space lengths shrink with the group.** In `buildGlovedHand`, `sleeve: 0.22` drawn at 0.55
  scale is a 12 cm forearm, so its cut end showed during the reload. `sleeveRingStep` keeps the
  sleeve's rings at the rifle's on-screen spacing when a sleeve is lengthened.
- **Merged meshes are not solids.** Overlapping boxes leave seams, and the background shows through
  them. Draw a silhouette as one extruded outline (`pistolProfileGeometry`), with openings such as the
  trigger guard as holes.
- **Every merged part needs a per-vertex `color` attribute.** A part without one renders black.
- **Pointing straight is a yaw value, not a position.** A hip pose with a large yaw points the muzzle
  across the screen, wherever the gun sits.
- **A hand fits the grip it was tuned for.** When the grip changes, move the anchor and re-check the
  finger curl. The index finger must sit inside the guard, on the trigger.

## Tooling

Run the dev server from the lane worktree: `npm run dev` serves on <http://localhost:5173/> with
hot reload, so probes can point at it with no rebuild. Until merge, the code you are working on exists
only on the lane branch.

Launch Chromium on the GPU; software WebGL is several times slower:

```js
import { chromium } from '@playwright/test';
const { openGame, step, input } = await import(`${LANE}/tests/e2e/support/driver.js`);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await openGame(page, 'http://localhost:5173/');
// The first click is consumed by the capture-the-mouse gate: without it, aim and fire do nothing.
await input(page, { type: 'mousedown', button: 0 });
await input(page, { type: 'mouseup', button: 0 });
await page.evaluate(() => window.__G.weapon.select('pistol'));
const advance = async (n) => { await step(page, n - 1); await step(page, 1, { render: true }); };
await advance(45);
```

The Playwright suite renders on the GPU by default; `PLAYWRIGHT_GPU=0` switches it to SwiftShader.

**Diagnostic colours (browser only).** Replace each part's material with a flat colour, keyed by its
index among the viewmodel root's children. The pistol's children are: 0 slide, 1 frame, 2 sights and
trigger, 3 barrel, 4 magazine, 5 muzzle flash, 6 firing hand, 7 support hand.

```js
await page.evaluate(() => {
  let root = null;
  window.__G.camera.traverse((o) => { if (o.name === 'viewmodel-p12') root = o; });
  const Std = root.children[0].material.constructor;
  const cols = [0x9a9a9a, 0x6a6a6a, 0xffd000, 0xbbbbbb, 0x30c030, 0, 0xe02020, 0x2050ff];
  root.children.forEach((c, i) => c.traverse((o) => {
    if (o.isMesh) o.material = new Std({ color: cols[i], emissive: cols[i], emissiveIntensity: 0.35, roughness: 1 });
  }));
});
```

**Isolated views.** Clone the viewmodel root onto the camera, hide the original, and pose the clone.
This leaves the live weapon untouched by the weapon update. Set
`clone.rotation.set(0, -Math.PI / 2, 0, 'YXZ')` for a side view and `(0.3, Math.PI - 0.7, 0)` for a rear
quarter. A scale of 2 at about 0.5–0.6 m in front of the camera fills the frame. Hide children 6 and 7
to see the model on its own.

**Animation grids.** Start the action, take a screenshot every 8 frames (16 shots cover a 1.9 s reload),
then tile them into one image with PIL. Do the same at each screen size.

**Reference overlay.** Mirror the side capture if the reference faces the other way, and put the two
next to each other. Map the reference's pixels onto the model's units through the part you fixed in
rule 2: `forward = rear + (refRearX - x) * s` and `up = top - (y - refTopY) * s`, where `s` is the
part's length in model units divided by its length in reference pixels.

## Process

- Record what the owner reports in their own words, in the rejection brief
  (`move-task --review-feedback-file`), and say what you will measure to prove each fix.
- Each fix gets `npm run check` (exit 0) plus the captures before the owner sees it.
- Keep the probes outside the source tree; they are throwaway.
