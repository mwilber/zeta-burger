# Development conventions

During development, level order behaves like a LIFO stack: the newest level is
played first. Prepend new levels to `LEVEL_CONFIG` in `src/level-config.ts`.
The array controls the development selector and Tester progression. Side Gig,
Full Time, and Lifer games select six unique levels at random, shuffled within
ascending `skillLevel` tiers (1 = Side Gig, 2 = Full Time, 3 = Lifer). Their tier
counts are respectively 3/3/0, 2/2/2, and 1/2/3. Side Gig and Full Time always start
with Luna; Lifer selects its skill 1 opener from the other skill 1 levels.
Keep a game's selected lineup
through progression; a new game selects again. Direct level selection remains
available in Tester and Design modes.
Keep existing level numbers, IDs, and asset filenames stable when reordering.
The current order is Avalanche (13), Blizzard (12), Srormfront (11), Grotto (10), Freeman (9), Megalopolis (8), Abyss (7), Event Horizon (6), Zero G (5), Trick Or Treat (4), Obsession (3), Meteor Shower (2), then Luna (1).

At level start, precompute `Game.deliverySequence` from shuffled rounds of the
delivery pad IDs, excluding the restaurant. Append rounds and truncate to the
selected skill's order count. Each delivery pad receives one order per complete
round before any pad repeats in the next round; scheduled orders follow this
sequence. Rebuild it for every level start or restart.

All levels fuel at the restaurant; dedicated fuel pads are removed. Hold F or
hold the visible right-side mobile FUEL button while docked to buy fuel. Pumping
stops on release, takeoff, a full tank, or insufficient funds. `REFUELING` in
`src/engine.ts` sets defaults (5 percentage points/second, $0.10 per point).
Optional level `refueling` overrides rate and price independently of skill.
Replacement ships dock at the restaurant with a full tank. Keep remaining pad
IDs and their artwork filenames stable; do not restore a fuel-station editor toggle.

Obsession introduces `seekers`: slow, animated cloud hazards that pass through
scenery and each other. They wander randomly while the ship is landed and pursue
it in flight. Landed ships are immune to seekers. Keep the generic name in code.

Delivery decks show only the pad number. The restaurant shows a burger icon.
Luna and Meteor Shower use continuous solid mountain ranges. Obsession and
Trick Or Treat ground two and three pads respectively. They share seeker
behavior, with white-sheet ghosts and decorated buildings in level-4 SVG assets.
Terrain profiles for levels 1–4, 9, 11 and 12 live in `src/terrain.ts`. After
building, run `node scripts/generate-terrain.mjs` to update the matching SVGs.


Gravity is configured per level (`gravity`, world units/second²). Zero G (5)
uses 0; existing levels use 100. Its stations drift with `motion: { vx, vy }` and
bounce off world edges and one another. Other stations can hit a docked
ship. Pads 1 and 2 span the full foundation width and have no buildings. In zero gravity, hold
Down on a pad for 250 ms to clamp; releasing early floats away.
A clamped ship rides the station until upward thrust or gear retraction.
Zero G alone uses `thrustScale: .3` (70% less acceleration on every thruster).

Event Horizon (6) uses a central `blackHole` gravity well with inverse-square
pull capped near its fatal event horizon. Five full-width decks orbit on a shared ellipse every
120 seconds. It has no downward gravity and uses full thrust. Landing immediately
blocks the pull without holding Down or using fuel; upward thrust or gear
retraction restores it. Pickup/delivery take 250 ms. Keep black-hole artwork
aligned with its configured radius.

Abyss (7) is underwater with gravity 35 and a reversing horizontal `current`.
Each deck spans its entire reef. The current moves whole stations, including art and collisions; water drag
carries airborne ships even without fuel. Docked ships ride pads for free,
with normal pickup/delivery timing. Its fish use the generic seeker behavior:
pursue in flight, wander while landed, and never harm a landed ship.
Four solid kelp fronds form two stationary dividers with staggered openings.
Only the ship (hull and gear) collides with plants; fish and drifting stations
pass through freely. Geometry lives in `src/abyss.ts`; after building,
`node scripts/generate-abyss-plants.mjs` regenerates matching level-7 SVGs.

Megalopolis (8) uses solid `structures` rising from street level as tower
barriers. Three pads sit on roofs (without islands) and three are attached
balconies with steel supports. Tower SVG artboards match the structure's exact
collision rectangle. Only numbered pads allow landing; all tower faces and
unmarked roof surfaces are fatal. Keep the upper flight lane and balcony
approach corridors clear. Gravity is 100, with full thrust and no seekers or
falling obstacles.

Freeman (9), named for Freeman Dyson, takes place inside a Dyson sphere. Its
central `star` shares Event Horizon’s inverse-square gravity and immediate free
docking, with half the strength and acceleration cap. Five stationary pads sit
in the concave side walls, leaving the top and bottom open. Gravity is 0 with full thrust, no seekers, and no
falling obstacles. The star’s visible surface matches its fatal radius; its
corona is decorative. Level-9 SVG assets show the sphere’s interior collectors.

Grotto (10) follows the mountain-cavern sketch: six pads, with the restaurant
outside in the upper left, a trailhead ledge above the entrance, and four pads
inside, including Cavern Outpost on the lower-left ledge. Six reusable convex
boulder shapes overlap to form the cavern walls,
central rock mass, and floor. Structure `outline` vertices use local world
units and must match their SVG silhouettes. Keep the entrance, routes around
both sides of the central mass, and lower passage navigable. Gravity is 100
with full thrust and no seekers or falling obstacles. Level-10 art has a blue
outdoor sky and recessed rocky cavern backdrop. Boulder geometry lives in
`src/grotto.ts`; after building, `node scripts/generate-grotto-art.mjs` regenerates
the matching SVG artwork.

Srormfront (11) is a thunderstorm with gravity 100, full thrust, and stationary
stations. Pads 1, 3, 4 and 5 sit on the plains below two sky pads. Its `storm` config drives abrupt horizontal wind gusts using the same
drag model as Abyss, including with empty fuel; docked ships resist the wind.
Lightning always targets a landing pad and locks its jagged path at warning
start. Electrical arcs zap outward from that pad for 3.5 seconds, at 1, 2, 4,
then 8 sets/second, with a quiet zap for each set. Warning starts are 3.6–6.4
seconds apart (half the original strike frequency). Bolts flash for 180 ms with
thunder. Landed ships are immune; airborne hulls and gear are vulnerable. Sweep
collisions along each bolt segment. Dense, harmless blue rain renders in front of the whole scene. Weather
uses gameplay time, freezes on pause/countdown/end, and resets on restart.
Storm tuning and shared bolt geometry live in `src/storm.ts`; artwork uses -11.

Blizzard (12) is alpine with gravity 100, full thrust, and Stormfront’s gusts.
Pads 0, 2 and 5 sit on snowy hills. Pads 1 and 4 align with the nearer peaks. Its `storm` disables lightning and uses white sleet
(short, harmless foreground streaks). Six falling snowflake hazards reuse the
meteor collision and lifecycle rules, including vulnerability while docked.
`fallingObstacleConfig` sets radius 24 (ship width) and speed 45–70 units/s;
meteor defaults stay unchanged. Artwork uses -12 with six-branched snowflakes,
snowy granite ledges, chalets, and distant alpine peaks/pines. After building,
`node scripts/generate-blizzard-art.mjs` regenerates the matching SVGs.

Avalanche (13) is a valley between two solid convex mountain slopes, with three
station ledges on the left and two on the right. Gravity is 100 with full thrust, no wind, seekers,
or falling obstacles. Its `boulders.spawnIntervalMin` and `spawnIntervalMax`
config set the random spawn delay bounds, currently 5–10 seconds; an omitted
minimum defaults to 1 second. Spawn side is random
in flight; while landed, new rocks spawn only on the opposite mountainside.
Existing rocks keep moving and remain dangerous to landed ships. Giant boulders
bounce and roll against slopes and stations, rotate with travel, and disintegrate
at the valley bottom. Geometry lives in `src/avalanche.ts`, and boulder physics
in `src/boulders.ts`. After building, `node scripts/generate-avalanche-art.mjs`
regenerates the matching level-13 SVGs.
