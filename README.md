# Claude’s Room

A miniature room in Three.js that runs on your own computer. Its resident, a clay version of the terracotta terminal mascot, works at the desk, reads on the sofa and climbs the stairs to sleep. The light follows the time of day and the weather.

![The whole room in the afternoon](screenshots/01-room.jpg)

The room is a small library on two levels: bookcases to the ceiling, a raised bed under an arched window, a cream computer on a walnut desk, and a corner for records. Everything in it is modelled and textured in code; there are no 3D files or image textures to load.

![Walking, working, resting and sleeping](screenshots/03-states.jpg)

## Run it

```bash
npm install
npm start        # builds, then serves it on this computer only and prints the address
npm run phone    # same, but also reachable from phones on your Wi-Fi
npm run dev      # development server on http://localhost:5173
npm test
```

`npm run phone` prints the address to open. Anyone on the same network can open it while it runs, and can read `status.json` if that file exists.

## Look around

- Drag or use the arrow keys to turn the room. Scroll, pinch, or press + and - to zoom. Zooming in follows the resident.
- Auto, Work, Rest and Sleep set the simulated status. Auto keeps a daily schedule: desk 9:00–12:30 and 13:30–18:00, bed 23:00–7:00, sofa otherwise.
- Settings has the live status switch, the weather and a time-of-day preview.

## Use the room

Click or tap something and the resident walks over, uses it, then goes back to its usual status. With a keyboard, press Tab to move from thing to thing and Enter to use one.

| Tap | What happens |
|---|---|
| The resident | It bounces and waves, and suggests a few things to do |
| Desk, chair or computer | It sits down and types for a while |
| Sofa, tall bookcase, or the books on the table | It reads a few pages on the sofa |
| Bed | It climbs up and takes a short nap |
| Floor lamp, wall lamps, desk lamp | It switches that lamp off or on. The wall lamps, the bookcase lamps and the lights around the arched window share one switch |
| Record player | The record player’s controls open |

Dragging still turns the room and pinching still zooms: only a short tap that doesn’t move counts. Choosing Auto, Work, Rest or Sleep ends a visit early. With Reduce Motion on, the resident goes straight to each place, the record doesn’t spin, its dance becomes a still, happy pose, and idle movement stops.

## Record player

1. Open the controls from the record player itself or the record button at the bottom.
2. Press “Choose audio” and pick a file you own or have permission to play. No music is included.
3. Press Play. The resident walks over and lowers the needle, and the sound starts when it lands. It does a short happy dance, then goes back to what it was doing while the record plays.

![The dance when a record starts](screenshots/07-record-dance.jpg)

You can pause, resume, stop, move through the recording and set the volume. The arm follows the recording and returns by itself at the end. It dances once per start, not when you resume. Without a file the record spins in silence and there is no dance. The file is read on this device only: it isn’t uploaded, copied or remembered after a reload. Which formats work depends on the browser.

“Open Claude livestream on YouTube” is an ordinary link that opens YouTube in a new tab. The room doesn’t load, embed or play anything from it.

## Task status

Status is simulated by default and labelled that way. To drive the room from real work, turn on “Follow live task status” in Settings and have your tool run:

```bash
npm run status working "Refactoring the parser"
npm run status idle
```

That writes `status.json` in this folder, which the page reads every three seconds while the switch is on. Any program can write the file itself:

```json
{ "state": "working", "task": "Refactoring the parser", "updatedAt": "2026-01-01T12:00:00Z" }
```

`state` is `working`, `idle`, `resting` or `sleeping`. Idle means the sofa by day and the bed at night. A `working` status with no update for 30 minutes counts as idle. The project never looks for status anywhere else. To use another source, replace `fetchStatus` in `src/status.js`.

## Weather

Weather is simulated until you choose “Live, by city”. The city name, then its coordinates rounded to about 10 km, go to [Open-Meteo](https://open-meteo.com/), which is free and needs no key. The room then uses that city’s sunrise and sunset. Without it, sunrise is 7:00 and sunset 19:00. The clock always shows this device’s time.

## Reproducible views

The address can override the time, weather, status and zoom for one visit: `?time=22:30&weather=snow&state=sleeping&zoom=3`
