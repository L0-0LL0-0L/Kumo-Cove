# Nori & Miso

![Nori and Miso play catch outside their tent on Bellwake Island](./game.webp)

Nori is seven minutes older. He checks the tent ropes before bed and always gives his brother the longer half of a bamboo shoot. Miso pretends he hasn’t noticed.

Their parents rowed through the two sea arches and left the twins on Bellwake with an orange, a sheet of sailcloth and a cracked brass bell. The brothers once rang it towards the sea, waiting for an answer. Now they use it to find each other in a downpour. **Two taps mean “I’m here.”**

## A visit to Bellwake

Open the game and watch the brothers decide what to do. They chase each other, play catch, look for shells, share bamboo, collect rainwater and take shelter together. Twice a day, as the tide drops, the submerged path to the arches emerges. A full day lasts twelve minutes.

| Control | What happens |
| --- | --- |
| Tap a cub | Say hello. Nori ducks his head and Miso hops when awake. |
| Select a name | See that brother’s mood, energy, appetite, warmth, play and bond. |
| Ring the bell twice or press B twice | The brothers find one another. |
| Clock | Change the weather or hold the light at dawn, noon, sunset or night. Resume the natural cycle from the same menu. |
| Journal | Read seven chapters in alternate voices or look through recent memories. |
| Speaker | Switch on the surf, wind, showers, bird calls and bell. |
| Drag, pinch or scroll | Orbit the twins or change the distance. |
| Map | Fly up above the island. Tap again to follow the brothers. |
| H and Escape | Hide or show the controls, then use Escape to leave a panel or reset the view. |

## Run locally

Use Node.js 22.12 or newer and npm. The lockfile pins the renderer, fonts and build tools.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The live scene needs WebGL 2. On a browser without it, the island shows a labelled still view with six renders. The simulation, weather controls and notebook remain active.

```sh
npm test
npm run build
npm run preview
```

For a single portable file, run `npm run offline`. Open `dist/Nori-and-Miso.html` in a browser. The export embeds the renderer, typefaces, artwork and notices. The app makes no network requests during play.

## Inside the island

- `sim.ts` coordinates the two brothers. Each has needs, movement, reactions and gestures. One shared activity keeps their actions in sync. The orange travels between their animated paws.
- `world.ts`, `clock.ts` and `weather.ts` provide geography, tide, time and weather for behaviour and rendering.
- `portrait.ts`, `cub.ts` and `actors.ts` build the original panda meshes and animate the characters. `coast.ts`, `sky.ts` and `engine.ts` draw the shoreline, foam, foliage, sky, shadows, rain and camp.
- `story.ts` holds seven story chapters and the brothers’ journal voices. `audio.ts` synthesises the soundscape. `main.ts` connects the controls, world and notebook.
- `persist.ts` saves world time, needs, counters and up to 90 memories in this browser. Returning after a break advances time, estimates needs and adds a few memories. Sharing the HTML creates an independent island for each visitor. Storage availability for local files depends on the browser.
- `simulation.test.ts` checks the schedule, motion, needs, shelter, paired activities, bell, sleep and save behaviour without a GPU.

The game uses local rules and authored dialogue. It needs no account, API key or hosted model. [Field notes](./FIELD-NOTES.md) explain the research and creative choices. [Third-party notices](./THIRD-PARTY-NOTICES.txt) cover the runtime dependencies.
