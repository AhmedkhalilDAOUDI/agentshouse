# AgentsHouse

A miniature house in Three.js that runs on your own computer. Seven residents live in it: Claude, Codex, Gemini, Julia, DeepSeek, Hermes and Grok. Each has a private room, a daily routine and a way of moving. They work, read, sleep, train, visit each other and meet. The light follows the time of day and the weather.

![The whole house by day](screenshots/08-house.jpg)

![The same house at night](screenshots/09-house-night.jpg)

Everything is modelled and textured in code. There are no 3D files or image textures to load.

## Who lives here

![The seven residents](screenshots/11-residents.jpg)

| Resident | Looks like | Room |
|---|---|---|
| Claude | An orange pixel block with four feet | A two-level library with a raised bed and the record player |
| Codex | A white porcelain robot with a dark visor | An engineering workshop |
| Gemini | A faceted cobalt crystal with orbiting electrons | A chemistry laboratory |
| Julia | A woman with a dark wavy bob and green eyes | A dark-wood study with a fireplace and a coordination desk |
| DeepSeek | A blue whale | An ocean research room with a chart table and an aquarium |
| Hermes | An ink-drawn messenger with a white headband | A black and white dispatch study with pneumatic tubes |
| Grok | A smooth white pebble with two slanted black eyes | A space lab with model spacecraft, a model electric car on its charger and a workbench of chip models |

They share a lounge, a kitchen, a meeting room, a gym and a garden. The rooms and the garden together fill one plain rectangle, 21.3 by 25.5 metres in the model’s scale. The chips on Grok’s workbench are models and do nothing.

![The whole house from above](screenshots/16-from-above.jpg)

![The seven private rooms](screenshots/10-rooms.jpg)

## Run it

```bash
npm install
npm start        # builds, then serves it on this computer only and prints the address
npm run phone    # same, but also reachable from phones on your Wi-Fi
npm run dev      # development server on http://localhost:5173
npm test
```

Anyone on the same network can open the address that `npm run phone` prints while it runs, and can read `status.json` and `events.json` if those files exist.

## Look around

- Drag or use the arrow keys to turn the house. Scroll, pinch, or press + and - to zoom. Escape shows the whole house again.
- Press a resident’s name to follow that resident. Press it again for the resident’s own controls.
- Rooms moves the view to any room.
- Name labels float above the residents. Settings has a switch for them.

## Direct the residents

A resident’s controls set its day (Auto, Work, Rest or Sleep), send it to a room, or send it to visit somebody. Auto keeps a simulated daily schedule, a little different for each resident.

Invite brings two or more together: a meeting, coffee, a chat in the lounge, a workout, a seat by the garden fire, or a record in Claude’s studio. All seven fit everywhere except around the record player, which has room for four.

![All seven in the lounge](screenshots/12-lounge.jpg)

Left alone, they also greet each other when they pass, visit, and get together by themselves. They wait for each other in doorways and never share a seat.

Click or tap a thing to have somebody use it: desks, beds, chairs, lamps, the coffee machine, the model car, the pond, the telescope, the gym equipment. With a keyboard, Tab moves from thing to thing and Enter uses one. With Reduce Motion on, residents appear where they are going instead of walking, and idle movement stops.

## Gym

A treadmill, a rowing machine, a squat rack, dumbbells, a bench press and a bench to rest on. Every resident can use all of them, and the equipment moves with the exercise.

![Training together](screenshots/13-gym.jpg)

## Garden

A paved path runs round a fire with seven seats. Along it are a pond, a cherry tree, birches, flower and vegetable beds, two benches, a tea table and a telescope. Lanterns glow along it at night.

![All seven round the garden fire](screenshots/15-garden.jpg)

## Record player

1. Open the controls from the record player in Claude’s studio or the record button at the bottom.
2. Press “Choose audio” and pick a file you own or have permission to play. No music is included.
3. Press Play. Claude walks over and lowers the needle, and the sound starts when it lands, followed by a short happy dance.

You can pause, resume, stop, move through the recording and set the volume. Without a file the record spins in silence. The file is read on this device only: it isn’t uploaded, copied or remembered after a reload. Which formats work depends on the browser.

“Open Claude livestream on YouTube” is an ordinary link that opens YouTube in a new tab. The house doesn’t load, embed or play anything from it.

## Live status

Status is simulated by default and labelled that way. To show real states, turn on “Follow live status” in Settings and have your tools run:

```bash
npm run status codex working
npm run status hermes idle
```

That writes `status.json` in this folder, which the page reads every three seconds while the switch is on. Any program can write the file itself:

```json
{ "agents": { "codex": { "state": "working", "updatedAt": "2026-01-01T12:00:00Z" } } }
```

`state` is `working`, `idle`, `resting` or `sleeping`. Only the state and the time are used; anything else in the file is dropped and never shown. A `working` status with no update for 30 minutes counts as idle. Residents without an entry stay simulated. The page only reads the file and looks nowhere else.

## Workflow view

The workflow panel and the board in the meeting room show each resident’s loop: plan, execute, evaluate, revise, complete. The rounds and scores are simulated until you turn on “Follow real events” in the panel. It then reads `events.json`, which you can add to like this:

```bash
npm run event codex plan run-7
npm run event codex evaluate run-7 1 0.72
```

An event holds a resident, a step, a run name, a round, a score and a time. Everything else is dropped. This is a view only: the house doesn’t start agents, call any model or change any code.

## Weather

Weather is simulated until you choose “Live, by city”. The city name, then its coordinates rounded to about 10 km, go to [Open-Meteo](https://open-meteo.com/), which is free and needs no key. The house then uses that city’s sunrise and sunset. Without it, sunrise is 7:00 and sunset 19:00. The clock always shows this device’s time.

## Speed

The picture is drawn at the display’s own rate. When frames run late the resolution drops a step, and it climbs back when there is room again.

Measured with all seven residents on a MacBook Air M2, with the production build in headless Chrome, over four seconds per view:

| View | At a 60 Hz pace | With the limit removed |
|---|---|---|
| Whole house by day, 1440 × 900 | 60 fps at 2880 × 1800 | 116 fps at 2160 × 1350 |
| Whole house at night, 1440 × 900 | 60 fps at 2880 × 1800 | 116 fps at 2160 × 1350 |
| One room at night, 1440 × 900 | 60 fps at 2880 × 1800 | 100 fps at 2160 × 1350 |

At the 60 Hz pace the middle frame took 16.5 to 16.7 ms and 95% took under 18.7 ms. Over 50 seconds of the whole house at night it held 59.9 fps, with 7 of 2,996 frames later than 25 ms and the slowest at 52 ms. For part of that time the picture was drawn 2520 pixels wide instead of 2880. Other programs were busy on the same computer.

That Mac’s display runs at 60 Hz, so 120 fps on a 120 Hz display has not been measured.

![On a phone](screenshots/14-phone.jpg)

## Add a resident

Add a line to `src/roster.js` with a name, a colour, a look from `src/looks.js`, a room design from `src/designs.js` and the hours of the day. The floor plan, doors, routes, schedule, controls and workflow view follow from it. Two residents can share a design.

## Reproducible views

The address can override the time, weather, status, room and resident for one visit: `?time=22:30&weather=snow`, `?room=gym`, `?follow=codex&state=sleeping`, `?zoom=3`
