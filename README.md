# tracer

Project an image onto paper so I can trace a giant poster by hand, one color at a time.

## What it does

- Splits an image into a set number of colors, or into my own paint colors (hex list)
- One layer per color, ordered light to dark, dark to light, or biggest first
- Merges tiny specks into the color around them so there's less to trace
- Shows the current layer filled, as an outline, all outlines, or the full color preview
- Keystone calibration: drag the 4 corners so the image lines up on the paper

## Run

Open `index.html` in a browser.

Keys: ←/→ layers · 1–5 view · C calibrate · F full screen · H hide panel

## Tests

`node test/run.js`
