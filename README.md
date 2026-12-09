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
- Feed, play, and nap buttons
- Hunger, happiness, and energy stats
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

## Planned
Sprite-sheet animations, skate movement, sound, inventory, unlockables, packaged macOS app.
