# Port Azure

A desktop 3D city builder for WebGL 2. All scenery, models, textures, icons, audio and simulation logic are generated locally by the project. The playable file has no runtime dependencies or external requests.

## Play

Open **Port-Azure.html** in desktop Chrome with graphics acceleration enabled. Use a desktop window of at least 1100 × 720 if possible. The first scene is a running metropolis with 34,699 residents. Open **New sandbox** in the upper right to build an independent settlement. The city menu contains both modes, save slots, import and export, an optional soundscape, automatic lighting and three render quality levels.

### Try a transit intervention

1. Pause with Space and open the car icon. Green streets have spare capacity. Orange and red indicate congestion.
2. Inspect a busy street. Choose a sampled journey to see the route, then follow a vehicle. Space resumes time.
3. Upgrade a busy corridor to an avenue or place a sequence of bus stops near housing and jobs. Both ends of a transit journey need access to distinct stops on the same road network.
4. Compare traffic flow, ridership and operating income after several routing updates. Check school and health coverage on the same streets. Congestion affects the distance providers can reach.

### Build a town

1. Lay a street about 20 cells long. Drag in two directions for an L-shaped connection. A road over water costs five times as much. A full crossing connects both banks.
2. Place a wind farm and water works beside the same street. Utilities are shared through connected roads. The water works needs electricity.
3. Zone about 12 apartment lots, 5 retail lots and 10 industrial lots. Place industry down the street from homes. Gold previews signal missing road access. Lots up to two cells from a road can develop. Build at least one residential zone before waiting for commercial or industrial construction.
4. Let several days pass at 3× or 8×. Watch the treasury and demand bars. The five colors indicate houses, apartments, retail, offices and industry in that order. A population of 100 earns a $2,500 grant. Further grants come at 500, 2,000, 10,000 and 50,000.
5. Add parks and schools, then expand emergency coverage. When a fire is reported, click the alert to check access or pay for mutual aid. A building loses a level after seven days without an adequate response.
6. Connect to the map edge and expand retail to support tourism. Look under **Parks** for the observation tower, wheel and marina.

### Controls

| Action | Input |
| --- | --- |
| Inspect a building or road | Click in Inspect mode |
| Move | Drag, WASD or arrow keys |
| Move while building | Shift + drag or middle drag |
| Rotate and tilt | Right drag, Q / E and R / F |
| Zoom toward pointer | Wheel |
| Recenter or jump | Home or click the minimap |
| Lay roads, paint zones, demolish | T, Z, X and drag |
| Exit tool or close panel | Right-click or Esc |
| Undo the last construction | Ctrl + Z, up to 20 edits |
| Pause or set 1×, 3×, 8× | Space, 1, 2, 3 |
| Map layers and budget | L and B |
| Toggle night, hide interface, orbit | N, H, O |
| Help | ? |

Undo restores the affected parcels and refunds the construction cost. Time and citywide cash flows continue. The camera can move while the simulation is paused. City menu dialogs suspend time.

### Saving

Quick save and one autosave per mode use browser local storage. Autosaves run every 20 days and before a city switch. Reopening the game starts a fresh metropolis. Use the city menu to load a saved city. Use **Export JSON** to keep a portable copy before moving the HTML file, changing browsers or clearing site data. Local storage availability for files depends on browser settings. Saves include the simulation, routing sample, camera and manual lighting selection. Vehicle animation phases, undo history, speed and interface state reset on load.

## Development

Node.js 20 or newer is sufficient for the build, local server and simulation tests. No installation step is required for these commands.

| Command | Purpose |
| --- | --- |
| `npm run build` | Rebuild the checked-in, self-contained Port-Azure.html |
| `npm start` | Serve index.html and the source modules on 127.0.0.1 port 4173 |
| `npm test` | Run deterministic simulation and persistence tests |
| `npm run test:browser` | Exercise the offline build with Playwright and installed Chrome |

The browser test is optional and requires the Playwright package on Node's module path. For a separate developer installation, run `npm install --no-save --package-lock=false playwright@1.57.0`. Set BROWSER_CHANNEL to msedge to use installed Edge. Rebuild the HTML before running the browser check. Append #debug to the game URL to expose the game object to integration tests. The normal launch does not expose this handle. The browser check was verified in Chrome.

Clone [kevinfff08/gpt-city-skyline](https://github.com/kevinfff08/gpt-city-skyline) with `git clone https://github.com/kevinfff08/gpt-city-skyline.git`. A standard clone uses ordinary Git commands.

The original development workspace keeps Git metadata in **.history** because it restricts writes to **.git**. In that workspace, use `.\city-git.cmd status` or `.\city-git.cmd log --oneline` from PowerShell. From other shells use `git --git-dir=.history --work-tree=. status`.

### Code map

| File | Responsibility |
| --- | --- |
| src/world.js | Grid, river, construction catalog and seeded metropolis |
| src/city.js | Edits, cash flow, demographic change, development and persistence |
| src/network.js | Components, multi-source Dijkstra, A* trips, congestion and catchments |
| src/fire.js | Fire risk, routing, response, displacement and visuals |
| src/game.js | Input, picking, previews, fixed simulation clock and render scheduling |
| src/mesh.js, src/urban.js, src/harbor.js | Terrain, instanced architecture, streets, shoreline and attractions |
| src/renderer.js, src/shaders.js, src/camera.js | WebGL passes, materials and perspective transforms |
| src/motion.js, src/sound.js | Moving vehicles, construction, signals, watercraft and audio |
| src/ui.js, src/icons.js, style.css | Management panels, toolbar, minimap and dialogs |
| tools/build.js | Offline packer for acyclic, single-line named imports and named declarations |

Edit modules in src, index.html or style.css and regenerate the release. The packer checks the combined script for syntax errors before writing it. It deliberately supports the limited module syntax used here.

## How the simulation works

The buildable area contains 106 × 106 cells. Each spans 32 metres. A day takes 2.4 seconds at 1×. An edit rebuilds connected components and matches lots to road access points. Each component accounts for its own labor, open positions, goods, power, water and transit. Public facilities have a finite catchment and service capacity. The green preview estimates reach before accounting for competing providers and saturation.

Households and workplaces are aggregated by parcel. Weighted origin and destination samples produce car, truck, visitor and bus routes. Route costs depend on road class and smoothed congestion. Network demand refreshes every 14 days, every three days in small towns, and after edits. Each frame interpolates representative vehicles on those paths, including lanes, signals and local queues. The moving cars visualize demand. Aggregate volumes determine the congestion used by the economy and service routing.

One daily step settles yesterday's accounts, updates routing when due, advances emergencies and changes lot occupancy and development. Employment, staffing, goods, education, access, pollution, public amenities and taxes affect local outcomes. Extended high demand and occupancy can upgrade buildings. Service outages cause departures and eventual vacancy. Indicators and historical graphs come from the running city.

The renderer uses instanced meshes, procedural facade and ground shaders, a directional shadow map, a planar river reflection, atmospheric haze and a depth-based post-processing pass. Static passes and parcel meshes are cached. Moving, editing and frequent rerouting take more time than a stationary view.

### Scope

Roads follow an orthogonal grid, with automatic river crossings. The terrain is fixed. A bus service links stops in placement order per connected component. Jobs and freight use aggregate accounting rather than an inventory for every business. There is no individual citizen life history, freeform interchange editor, terraforming, railway system or multiplayer. The lighting cycle is optional and independent of demand. Pedestrians, boats and ambient audio are scenic. This is an original, smaller-scale city simulation.
