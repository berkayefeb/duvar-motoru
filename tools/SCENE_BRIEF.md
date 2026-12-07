# Duvar Motoru — scene brief (read fully before writing)

"Duvar Motoru" is a personal macOS live-wallpaper app. Each wallpaper is ONE self-contained HTML file
(`wallpapers/<id>/index.html`, inline CSS+JS, no external resources) that renders an animated scene out of
monospace ASCII characters on a canvas. The user loves vivid, detailed, creative scenes with glow.

Reference implementations to read first (copy their structure): `wallpapers/sakura/index.html`,
`wallpapers/okyanus/index.html`, `wallpapers/fener/index.html` (the user's favourites), `wallpapers/aurora/index.html`.

Conventions (follow exactly):
- Cell grid CW=7, CH=11 px, font `bold ${CH}px Menlo, Monaco, monospace`, textBaseline top, DPR capped at 2.
- Per-frame char buffer + palette-index buffer, allocated once on resize; draw bucketed by colour.
- A second canvas `#glow` sized W/5 x H/5 with CSS `filter: blur(6-8px) brightness(1.6-1.9) saturate(1.4);
  mix-blend-mode: screen`, which drawImage()s the main canvas each frame (bloom).
- FPS cap 20 (requestAnimationFrame + timestamp check). Keep it light: no per-frame allocations in hot loops.
- Handle resize. Body gets a fitting CSS gradient background. Compose for a full 16:10 screen (1512x982);
  the bottom ~8% is covered by the Dock, the top ~3% by the menu bar, so keep key subjects away from those.
- Printable ASCII only. A short header comment in the script describing the scene.
- Quality bar: layered depth (far/mid/near), shading, several independent moving things, a clear focal subject,
  rich colour. It must read instantly as what it is. Avoid flat, sparse or muddy results.

For every scene also write `wallpapers/<id>/meta.json`:
`{"name": "<Turkish title>", "desc": "<one Turkish sentence, ~20 words>", "tags": ["ASCII", "..."], "cat": "<category>"}`
Category is given with your assignment (one of: Yılbaşı, Deniz, Japonya, Fırtına, Uzay, Doğa, Şehir).

Verify each scene in the browser: a static server serves the project root at http://localhost:8770, so open
http://localhost:8770/wallpapers/<id>/index.html. Other agents share the browser: create your OWN tab with
mcp__Claude_Browser__tabs_create, navigate it first, then resize_window (width 1440, height 900) and pass that
tabId to every browser call. Take screenshots, check read_console_messages (onlyErrors), iterate until it looks
genuinely good. Close your tab when done.

Rules: only create/edit files inside your own `wallpapers/<id>/` folders. Do not touch library.js, gallery.html,
build scripts or other wallpapers. Do not use python3, git, make or clang (they pop an install dialog on this Mac);
perl and shell builtins are fine. Final report: just the list of ids and one line each on anything notable.

## Round 2 additions (read these too)

meta.json now also needs `"keywords"`: 8-15 lowercase Turkish nouns for the things actually visible in the scene
(e.g. ["ay","çam ağacı","kar","tren","köprü","geyik"]). The gallery search uses them, so "ay" must only be listed
when a moon is really there. Category list is now: Yılbaşı, Deniz, Japonya, Fırtına, Uzay, Doğa, Şehir, Fantastik.

What the user said about the first 34 scenes (his taste — follow it):
- LOVED: `kartreni` and `firtinagemi` (detailed, well-modelled main subject), the huge moon in `kizak`, `kraken`
  (creative idea), `sakuratren`, `somine`, `havaifisek`, `kardanadam`, `astronot`, the palms in `sahil`. Read
  `wallpapers/kartreni/index.html` and `wallpapers/firtinagemi/index.html` as your quality reference.
- DISLIKED: cluttered scenes where nothing reads (`lotus`), small or crude human figures, choppy motion that jumps
  cell by cell (`denizalti`), models that look "generic, artificial and sparse" (`karkuresi`), an idea that is good
  but looks ugly (`yanardag`), thin unconvincing objects (the meteors in `meteor`).
- So: ONE big, carefully modelled focal subject with real shading and silhouette; a calm, readable composition;
  few but good secondary elements; smooth motion (keep positions as floats, move slowly and continuously, ease in
  and out, never teleport); if you draw people or animals make them large enough to model properly or leave them out.
- Painting solid dark/colour shapes on an underlay canvas beneath the characters is allowed and encouraged when it
  makes masses read as solid.

Practical: keep your scratch files in your own subfolder of the scratchpad (other agents share it). The Browser
pane has a tab cap; if tabs_create fails, verify with headless Chrome instead:
`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir=<your scratch dir>/chrome
--window-size=1512,982 --virtual-time-budget=6000 --screenshot=<out.png> http://localhost:8770/wallpapers/<id>/index.html`
then Read the PNG. Never create folders in wallpapers/ other than your scene ids.
