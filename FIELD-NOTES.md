# Bellwake Island field notes

**Nori & Miso** · A design and engineering study of [Pikku’s World](https://pikku.world/) · 15 December 2026

## What makes a small world feel alive

The strongest idea in [Hayden Bleasel’s Pikku project](https://github.com/haydenbleasel/pikku) is that the animal has something to do before the visitor arrives. Watching has a reward even if you never touch a control. With two cubs there is a new question every few seconds. When one brother needs something, does the other notice?

For the twins, the clearest test is rain. The light should soften first. The wind catches the flags. A brother stops playing and heads for cover, and the other follows. Out in the clearing the ground is still getting wet. When the sound is on, the change should be audible without looking. A single event ties scenery, movement, the camp and the journal together.

## How the reference works

| Layer | Observed in the published project | Consequence for a pair of pandas |
| --- | --- | --- |
| World | One Cloudflare Durable Object holds the canonical history. Shared TypeScript rules project a saved state forward to a moment in time. A Worker handles requests and the live feed. | Keep time, needs and choices separate from the rendering loop. A slow GPU should make a walk less smooth without making the characters less hungry. |
| Decisions | Pikku receives a description of its current situation and a limited choice of actions. A model selects one. The simulation enforces the rules, and a scripted substitute can run without a key. | Treat a shared game as one coordinated action with two roles. If both actors independently decide to be the catcher, the orange goes nowhere. |
| Memory | The diary preserves the sequence of events. Selected memories can affect later decisions. During sleep, proposals for what to remember pass through deterministic checks. | Separate authored origin stories from the little things that happened in this particular visit. Sonically and visually, the two taps should have the same meaning in each. |
| Viewer | Three.js builds the visible land, creatures and objects in the browser. Palette variation and faceted lighting give the shapes their character. Small movements can be calculated locally. | Spend geometric detail on the eyes, cheeks, paws, cloth and silhouettes. The player should be able to distinguish Nori from Miso in the dark by shape and movement as well as by scarf colour. |
| Weather | The reference computes weather in seeded two-hour periods. Exposure changes comfort. A separate lunar cycle moves the tide. | Let the same rain event change the cubs’ plans, shelter, light and sound. Let the sea move independently so the beach still changes in clear weather. |

Sources for this section include the project’s [architecture](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/reference/architecture.mdx), [decision loop](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/mind/turns.mdx), [memory rules](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/mind/memory.mdx), [needs](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/island/needs.mdx), [weather](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/island/weather.mdx) and [tide model](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/island/moon-and-tide.mdx).

## The picture, from the ground up

### Scale and composition

At its usual distance, the reference camera sits 6.5 world metres away, aiming about 0.52 m above the ground. A 32° vertical field of view on wide displays, low tilt and a small lead in the direction of travel make the surroundings feel tall. Portrait screens get a wider vertical field. The implication for two cubs is to frame the space **between** them. The viewer should see the throw, the moment in mid-air and the catch without having to steer.

A strong establishing view has three planes. A scattering of little shells or the tips of leaves lies just inside the nearest edge. The cubs sit in a patch of readable light, with space around their ears and between their paws. Farther away, a tent opening and a gap in the trees lead to the sea. Looking through the scene matters as much as looking at its contents.

### Light, depth and water

Pikku uses a moving directional source, changing atmospheric colour, shadow detail and post-processing including contact darkening, low-sun light shafts, glow and colour grading. Flat faces reveal the direction of the light. Grass, leaves, cloth and cloud shadows respond to a common wind. The strongest cue that an object belongs in the scene is a shadow exactly where it touches the ground.

The sea samples the depth above the seabed. Close to land the bottom contributes more colour, and changing water level moves the foam line with it. A glint is brightest where a small surface facet catches the sun toward the camera. In a stylised world these three observations often communicate more than additional waves.

### Performance and sound

The reference has three quality tiers. It budgets grass, reflections, shadows and finishing effects according to device capability, then measures performance and can step down. Faces and large silhouettes deserve the last cuts. Its opt-in soundscape is synthesised. The mix varies with place, time and weather. A thinner bell tone followed by a softer second ring is especially useful here because visitors learn the brothers’ signal by ear.

Sources include [scene design](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/viewer/scene.mdx), [camera code](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/src/client/scene/camera.ts), [lighting and staging](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/src/client/scene/stage.ts), [water](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/src/client/scene/water.ts) and [sound](https://github.com/haydenbleasel/pikku/blob/main/apps/pikku/docs/viewer/sound.mdx).

## What changes on Bellwake

Nori is seven minutes older. When he cuts a shoot in two, he measures the halves against one another and quietly gives Miso the longer one. Miso will try anything once, including teaching a crab to catch. Their parents sailed away and left them on this strip of sand. The brass bell stayed behind.

The bell gives the brothers a small, practical way of looking after one another. They can find each other when the rain turns the world white. First the bell hangs facing the sea, ready for an answer from the boat. Later it faces the two sleeping mats. The boys have changed what it means to wait for someone.

The first edition used an accelerated day with a private, local simulation and authored writing. The reference keeps real time and can run remotely without an audience. The second edition adds a shared schedule and separate memories for the twins. Public gifts, external mail and social posting stay outside this story. The island, rigs, interactions and story are original. The visual study is based on source and documentation. The reference site exposed its live interface in the research browser but its WebGL scene was unavailable there.

## A second visit to the cove

Miso calls the sheltered water the Sky Pool because his paws turn the blue into little pieces of white cloud. Nori ties two knots in a length of rope to remember where they left their sandals. They own no sandals. Miso likes the knots too much to say anything.

On the beach a cub’s weight moves from foot to foot. In the water the chest becomes buoyant, the legs kick behind him and the head stays up. The same tide that opens the causeway changes where the brothers begin paddling. A shower sends them back across the foam. Their conversation follows that movement. A bubble points to the cub whose mouth is moving, and his brother takes a breath before he answers.

The shared schedule gives each twin a turn at being the one with an idea. One request writes the opening, and the other reads it and answers in a different voice. The model can choose a trip into the water. The simulation determines the path and whether the water is safe. A reader can still visit the island without the server. The journal distinguishes those authored exchanges from a live round.

## Review through a visitor’s eyes

- Watch a full pass of the fruit. Can you tell who initiated the game and whose turn comes next?
- Change from bright sun to rain. Check the roofline, the sound, the fire and both brothers’ response.
- Compare low sun with midnight. The white fur should remain readable, the black eye patches should stay distinct from the pupils, and a light source should explain each warm highlight.
- Turn the camera, pull out, then return to the twins. Repeat on a tall phone.
- Revisit the journal after a change in activity. Story chapters should remain stable while observations reflect the world.
- Start a swim at noon, call the brothers home, then try again in rain. Follow both sets of paws from the water to dry land.
- Open Talk. Check that the reply comes from the other brother and that you can tell a live exchange from a local one.


## Watching the brothers choose

A bell can interrupt an outing, a shower can call off a search, and a tired cub can decide he wants company. The fast local decisions use each brother’s last observation. The shared worker asks for two new proposals every minute. The most useful comparison is between what the pair proposed, what they actually did and which parts each remembers.

For a repeatable check, visit the map, choose an empty patch of the west coast and watch their distance on the walk home. A detour can be worth remembering even when it yields no treasure.
