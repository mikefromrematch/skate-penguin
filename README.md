# Skate Penguin 🐧🛹

A pixel-art desktop pet prototype. Pip is a skateboarding penguin who can be fed, played with, and put to sleep.

## Requirements
- Node.js 20 or newer
- macOS (prototype target)

## Run locally
```sh
npm install
npm start
```

## Current prototype
- Transparent, always-on-top desktop companion window
- Pixel-art penguin drawn in canvas
- Five companions: Pip, Shredasaurus, The Mechanic, Squeaks and Embers
- Feed, play, and nap buttons
- Hunger, happiness, and energy stats, which keep changing while the app is closed
- Moods (hungry, sleepy, bored, sad, sick) with their own poses, lines and behaviour,
  plus a macOS notification when your pet really needs you
- Stars for looking after your pet and a daily streak bonus, spent in the Closet: 64 items
  across hats, glasses, neckwear, backpacks/capes/wings, animated effects and rides, worn
  one per slot, plus deck paint
- Skate Jam: Play starts a 30-second mini-game (jump cones, grab snacks) that earns stars
- Day and night sky that follows your clock, trick wipeouts, tickle reactions, and
  synthesized sound effects with a mute button
- Local save using browser storage
- Drag window by its title bar

## Artwork
The sprite sheets are cut straight from the artist mockups in `tools/sprites/reference/`
by `tools/sprites/extract.py` (Python 3 on macOS, no extra packages):

```sh
python3 tools/sprites/extract.py analyze   # find every drawing in the mockups
python3 tools/sprites/extract.py build     # write src/assets/sprites/*.png
```

To swap a frame, open `tools/sprites/boxes.html?name=pip` through a local web server to see
each drawing's number, then edit `PICKS` in `extract.py`. `tools/sprites/preview.html` plays
every animation.

The build also cuts the Closet items (from `reference/accessories-mockup.webp`), board skins
and snacks, and writes `src/sprite-data.js`, which records where each frame's head, neck,
back and deck are. Items attach to those points every frame, layered in front of or behind
the pet, and skins get painted onto the board. Per-pet nudges live in
each character's `accessoryFit` in `src/renderer.js`.

## Planned
Menu bar icon, launch at login, auto-update.
