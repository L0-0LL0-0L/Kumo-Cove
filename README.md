# Nori & Miso

![Nori and Miso play catch outside their tent on Bellwake Island](./game.webp)

Nori is seven minutes older. He checks the tent ropes before bed and always gives his brother the longer half of a bamboo shoot. Miso pretends he hasn’t noticed.

Their parents rowed through the two sea arches and left the twins on Bellwake with an orange, a sheet of sailcloth and a cracked brass bell. The brothers once rang it towards the sea, waiting for an answer. Now they use it to find each other in a downpour. **Two taps mean “I’m here.”**

## A visit to Bellwake

Open the game and watch the brothers decide what to do. They chase each other, play catch, look for shells, share bamboo, collect rainwater and take shelter together. On warm days they paddle in the inlet east of camp. Miso starts the splash fight. Nori always says he won’t join in. Twice a day, as the tide drops, the submerged path to the arches emerges. A full day lasts twelve minutes.

| Control | What happens |
| --- | --- |
| Tap a cub | Say hello. Nori ducks his head and Miso hops when awake. |
| Select a name | See that brother’s mood, energy, appetite, warmth, play and bond. |
| Ring the bell twice or press B twice | The brothers find one another. |
| Swim or S | Follow them into the cove. Choose Shore to bring them back. On a rainy night, you can visit a sunny noon on your screen. |
| Clock | Change the weather or hold the light at dawn, noon, sunset or night. Resume the natural cycle from the same menu. |
| Journal | Read seven chapters in alternate voices and look through recent memories. Talk shows who said what, with optional on-device voices. |
| Speaker | Switch on the surf, wind, showers, splashes and bell. |
| Drag, pinch or scroll | Orbit the twins or change the distance. |
| Map | Fly up above the island. Tap again to follow the brothers. |
| H and Escape | Hide or show the controls, then use Escape to leave a panel or reset the view. |

## Run locally

Use Node.js 22.12 or newer and npm. The lockfile pins the renderer, fonts and build tools.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The live scene needs WebGL 2. On a browser without it, the island explains how to return to 3D. The simulation, weather controls and notebook remain active.

```sh
npm test
npm run build
npm run preview
```

For a single portable file, run `npm run offline`. Open `dist/Nori-and-Miso.html` in a browser. The export embeds the renderer, typefaces, artwork and notices. Opening the export from disk works offline. Serving it over HTTP also enables read-only requests to the island’s shared feed.

## Checking the island

`npm test` requires no keys or network. The tests include a five-minute run through both agent turns, the public feed, two visitors with different device clocks and expiry of the last decision. Provider replies are fixtures for this test. A live round requires a funded project and the private job described below.

## Inside the island

- `sim.ts` coordinates the two brothers. Each has needs, movement, reactions and gestures. One shared activity keeps their actions in sync. The orange travels between their animated paws.
- `minds.ts` validates the shared plan and coordinates each exchange. It accepts ten possible activities and two speakers. It drops old plans, escapes captions in the journal and never executes generated text.
- `spray.ts` emits droplets from the twins’ actual forepaw positions. Drop trajectories follow gravity, rings stay at their point of origin, and contact with the next wave ends a flight.
- `world.ts`, `clock.ts` and `weather.ts` provide geography, tide, time and weather for behaviour and rendering.
- `portrait.ts`, `cub.ts` and `actors.ts` build the pandas and the small animals who share their beach. `coast.ts`, `sky.ts` and `engine.ts` draw the shoreline, foam, foliage, sky, shadows, rain and camp.
- `story.ts` holds seven story chapters and the brothers’ journal voices. `audio.ts` synthesises the soundscape. `island.ts` connects the controls, world and notebook.
- `persist.ts` saves world time, needs, counters and up to 90 memories in this browser. Returning after a break advances time, estimates needs and adds a few memories. Sharing the HTML creates an independent island for each visitor. Storage availability for local files depends on the browser.
- `simulation.test.ts` checks the schedule, motion, needs, shelter, paired activities, bell, sleep and save behaviour without a GPU.

![Nori and Miso in the shallows](./swimmer.webp)

## How the brothers talk

The hosted island gives each brother his own goals and memories. Both use `gpt-4.1-mini` through the OpenAI Responses API. Each request includes only that brother’s private state and the shared scene. The brother answering also sees the other’s new proposal. Nori plans around what can go wrong. Miso starts with what might be fun. They take turns proposing five moments in their day. Their choices and remarks arrive in a shared round.

The viewer reads `GET /api/bellwake` every twenty seconds while visible. It sends no prompts. Each new minute can introduce a new decision. Sun, rain, sleep, the tide and a call on the brass bell can interrupt a plan. Local movement and recovery continue between decisions. Every visit can have its own camera, moods, bell calls and weather experiments.

A current hosted round appears in **Journal → Talk**. Opening the portable file, losing the connection past the end of a round or starting without a provider leaves the twins with a local routine. Lines from the authored story are labelled separately. Speech bubbles work without audio. The optional voice button uses local English voices on browsers that provide them.

Keep the provider secret on the server. Each request uses `store: false`. OpenAI API usage is billed to the project that issued the key. An exhausted balance stops the current round without a retry or a switch to another provider. No browser configuration requires an API key. The hosted design uses two OpenAI requests per five-minute slot for the island as a whole, including unattended time. If every slot runs, that amounts to 576 requests in 24 hours. Local play uses none.

## Running a separate hosted island

The browser, the decision logic and their tests are in this repository. The production site mounts the same React scene in its router and invokes the agent job through its authenticated scheduler. This checkout supplies a small Node server and a separate command for a private scheduler. They use the same five tables and public JSON format.

1. For a fresh Supabase project, apply [bellwake.sql](./bellwake.sql) once. This creates the island with scheduled generation and test calls disabled. Skip this step for an existing island.
2. Run `npm run build`. Serve the site with `npm start`. The reader needs only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. By default it listens on 127.0.0.1 at port 3000. You can set `HOST` and `PORT` in the server environment.
3. Give the private job process `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` through your host’s secret manager. Never put these in a browser build. For a first test on a fresh database, set `test_rounds_left` to 1 on the single row of `bellwake_settings` and run `npm run round` once. This can incur up to two billable requests.
4. Confirm that the private job reports success, both agents have new timestamps and the public feed shows a five-part plan. If OpenAI declines the request, the last successful plan remains intact. The scheduled worker records an error code and spends no further attempts in the claimed interval.
5. For continuous operation, set `interval_minutes` to 5 and `enabled` to true, then schedule `npm run round` every five minutes on one private worker. Stop that worker and set `enabled` to false to pause. Leave the second worker off when connecting to an island already served by the production scheduler.

Only `GET /api/bellwake` is available for the public snapshot. It excludes the two brothers’ private memories, needs, provider output and credentials. The fixed slot and the call counter are claimed in PostgreSQL. Refreshing the website cannot create a new round.

[Field notes](./FIELD-NOTES.md) explain the research and creative choices. [Third-party notices](./THIRD-PARTY-NOTICES.txt) cover the runtime dependencies.
