# ZBE Spain · Documentation

ZBE Spain is an independent demo that shows Spain's Low Emission Zones (Zonas de Bajas Emisiones, ZBE) on an interactive map, with the rules that apply right now to the DGT environmental label you choose, and checks car routes against them. When a route enters a zone your label cannot enter, it shows how far you can drive before the boundary, so you can look for a place to leave the car.

It is not an official DGT or city council service. The data is for guidance only, personal exemptions are not taken into account and a route is not a guarantee of legal access.

## Goals

- Show only real zone data, read live from a maintained source, without inventing boundaries or rules.
- Be honest about uncertainty: zones whose access depends on conditions, or that publish no rules, are flagged for review instead of being treated as allowed or forbidden.
- Stay free to run: static hosting on GitHub Pages and free public services, with no keys, accounts or server of its own.
- Keep the geographic core small, typed and tested, separate from the interface.

## Features

- **Label choice.** The menu asks for the label on every visit (zero emissions, ECO, C, B or no label) and opens the map with it. Nothing is stored: neither the label, nor addresses, nor routes.
- **Zones coloured by verdict.** Each zone is shown as forbidden, forbidden in a warning period, with conditions, allowed or without published rules, always with its name in text, never by colour alone. Below zoom level 10 each zone is also marked by a point so small zones stay visible.
- **Zone details.** Selecting a zone on the map or in the list shows its verdict for your label, the conditions that apply now, every published rule with its schedule and dates, the sanction state, the reliability of the data, the date Atlas ZBE last checked it and a link to the official source.
- **Verdicts that follow the clock.** Rules with schedules are reassessed every minute in Spanish peninsular time, and the map, the zone details and the route update with them.
- **Route planning.**
  - The origin and the destination can be searched as addresses in Spain (press Enter) or picked on the map.
  - The route is requested as soon as both are set and is recalculated when the label changes.
- **Route check.**
  - The route is drawn in green where you may drive and in dashed red inside forbidden zones.
  - The summary shows the distance to the last point before the first forbidden zone, the distance from there to the destination, and the whole length and driving time.
  - It always reminds you that this point is not necessarily a place where you may stop or park.
- **Origin inside a zone.** If you set off from a forbidden zone, a separate box says so and the way out is drawn in red. Crossing other zones of the same city on the way out does not count as a new entry.
- **Excluded roads.** Motorways that a city excludes from its zone, such as the A-3 inside Madrid up to the M-40, are detected and drawn in green with a light centre line, so it is clear that the road can be driven although it crosses the zone.
- **Zones to review.** Zones with conditions or without published rules do not cut the route. They are listed under the result, and the summary says when the origin or the destination is inside one of them.
- **Where to leave the car.**
  - On request, the summary lists up to five public car parks outside the forbidden zones near the stop point, park and ride first, with their kind, price and size when OpenStreetMap has them.
  - If everything around the point is inside the zone, the search moves back along the route.
- **Phones.** The label and the route fields come first, then the map, then the result. A status chip next to the fields sums up the result in a few words and leads to it.
- **English and Spanish.** The language is shared with the rest of the portfolio through `localStorage["lang"]`, and is applied before the first paint.
- **Accessibility.** Keyboard navigation, visible focus, status messages announced to screen readers and `prefers-reduced-motion` support.

## How a route is checked

```text
Atlas ZBE zones + label + current time  →  verdict of each zone  →  forbidden zones (forbidden, warning period)
OSRM route  →  crossings with forbidden boundaries  →  stretches  →  stop point, corridors, zones to review
```

1. **Verdicts.** Every zone is assessed for the chosen label at the current moment (see [Restriction criteria](#restriction-criteria)). Only zones that are forbidden or in a warning period cut the route.
2. **Crossings.**
   - The route is intersected with the boundaries of the forbidden zones whose bounding box meets the route's.
   - Every crossing splits the route into pieces, and the middle of each piece tells whether it lies inside a zone.
   - Testing whole pieces, instead of each crossing, handles routes that start inside a zone, that only touch a boundary, that cross holes in a zone or that cross several zones.
3. **Stretches.** Consecutive pieces of the same kind are joined. Pieces inside a forbidden zone are `restricted`, the rest `allowed`.
4. **Origin inside a zone.** The zones of the city the route starts in are the area being left. The first entry is looked for in a zone of another city, and the way out ends where the route leaves that area for the last time before it.
5. **Stop point.** The last point before the first entry is placed 30 m before the boundary, along the route.
6. **Corridors.**
   - Along the allowed stretches, every 40 m the route is probed 30, 80 and 200 m to each side, perpendicular to its direction.
   - A sample with a forbidden zone on both sides at the same distance belongs to a corridor.
   - Samples less than 600 m apart are joined, so junctions do not split a motorway, and runs shorter than 150 m are ignored.
7. **Zones to review.** Zones with conditions or without published rules that the route crosses, starts in or ends in are listed apart.
8. **Car parks.**
   - Nominatim is asked for `[amenity=parking]` inside a 3 km square around the stop point.
   - Only car parks open to the public, or with no access tag, and outside every forbidden zone are kept. They are sorted by distance, with park and ride counted as half a kilometre closer.
   - When there are none, the search moves to where the corridor leading to the stop begins and then back along the route every 3 km, with at most four searches.

## Restriction criteria

The demo assesses a **passenger car of a visitor**: not registered in the city and without personal exemptions (residents, permits, historic vehicles, people with reduced mobility). Rules apply **now**, in Spanish peninsular time. Public holidays are not known, so every day is treated as a working day.

| Verdict                   | Meaning                                                                                                                         | Cuts the route              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Forbidden                 | Your label cannot enter now and fines apply                                                                                     | Yes                         |
| Forbidden, warning period | Your label cannot enter, but there are no fines yet                                                                             | Yes                         |
| With conditions           | Depends on the time, pollution episodes, the fuel, a number of days a year, only reaching a car park or only signposted streets | No, it is listed for review |
| Allowed                   | No published rule restricts your label now; also zones that exist but are suspended or have no restrictions                     | No                          |
| No published rules        | The source does not publish the rules of this zone                                                                              | No, it is listed for review |

Rules that Atlas ZBE does not describe in a known way are left out rather than guessed. A zone whose data cannot be read at all is skipped, and the status line says how many were skipped.

## Technology

- TypeScript and [Vite](https://vite.dev/), without a framework. The build is static: two HTML pages, their scripts and styles.
- [Leaflet 1.9.4](https://leafletjs.com/) with [OpenStreetMap](https://www.openstreetmap.org/) raster tiles, inverted with CSS to match the dark theme.
- [Turf](https://turfjs.org/) as separate modules (`@turf/line-intersect`, `@turf/boolean-point-in-polygon`, `@turf/along` and others), not the whole package.
- [Vitest](https://vitest.dev/) for the geographic core, [oxlint](https://oxc.rs/docs/guide/usage/linter) and [Prettier](https://prettier.io/).
- GitHub Pages and GitHub Actions for publishing.

## Architecture

```text
Browser (GitHub Pages)                                        Public services
index.html ── menu/main.ts ── label picker ── map.html?label=B
map.html ── app/main.ts ─┬─ zones/atlas-zbe-source.ts ──────▶  datos.atlaszbe.es/v1  (zones, credits)
                         ├─ routing/osrm-router.ts ─────────▶  router.project-osrm.org  (driving routes)
                         ├─ routing/nominatim-geocoder.ts ──▶  nominatim.openstreetmap.org  (addresses, car parks)
                         ├─ zones/restriction.ts, routing/route-check.ts, routing/corridors.ts  (in the browser)
                         └─ map/*.ts (Leaflet) ─────────────▶  tile.openstreetmap.org  (base map)
```

| Folder                     | Responsibility                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/zones/`               | Atlas ZBE download and parsing, the Spanish clock, the verdict of each zone for a label, and the texts of verdicts and rules                     |
| `src/routing/`             | OSRM routes, Nominatim search with its one-request-per-second limit, the route check, corridors and car parks. No DOM: everything here is tested |
| `src/map/`                 | Leaflet: base map, zones, the drawn route with its markers, and picking a point on the map                                                       |
| `src/app/`                 | The map page: composition and shared state (`main.ts`), data status, legend, zone details and list, route form and summary                       |
| `src/menu/`, `src/labels/` | The menu page, the label cards and the link that passes the label to the map                                                                     |
| `src/i18n/`                | Language choice shared with the portfolio, translation of the static HTML and the language switch                                                |
| `src/styles/`              | Design tokens and fade-in copied from the portfolio style guide, and the styles of each page                                                     |

The HTML is written in Spanish, and each translatable element carries its English text in `data-en`. Content created by scripts translates itself when the language changes. Text from external sources is written with `textContent`, never `innerHTML`. Every request has a timeout, and every failure says what happened and what the visitor can do.

## Project structure

```text
.
├── .github/workflows/deploy-demo.yml
├── docs/zbe-spain.png
├── src/
│   ├── app/
│   ├── i18n/
│   ├── labels/
│   ├── map/
│   ├── menu/
│   ├── routing/
│   ├── styles/
│   └── zones/
├── index.html
├── map.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── LICENSE
├── README.md
├── README_en.md
└── README_es.md
```

## Data sources and services

### Atlas ZBE

Zones come from [Atlas ZBE](https://atlaszbe.es), an open dataset of Spain's Low Emission Zones that combines the DGT's data with municipal sources and is reviewed every day. The map reads `zonas.json` and `meta.json` from [datos.atlaszbe.es/v1](https://datos.atlaszbe.es/v1/) every time it opens, so new zones and boundary changes appear without updating the demo.

- 123 zones at the time of writing, each with its boundary as a MultiPolygon, its rules per label and schedule, its sanction state, dates and a link to the official source.
- Only verified zone boundaries are used. Atlas ZBE also publishes unverified OpenStreetMap boundaries, which the demo does not use.
- The service allows browser requests from any origin (CORS), so no proxy is needed.

### OSRM

Driving routes come from the public demo server of the [Open Source Routing Machine](https://project-osrm.org/) (`router.project-osrm.org`), which routes on OpenStreetMap data. It is meant for light use, so a route is requested only when both points are set. When there is no road route between the points, the demo says so.

### Nominatim

Address search and the car park search use [Nominatim](https://nominatim.org/), the OpenStreetMap search service, under its [usage policy](https://operations.osmfoundation.org/policies/nominatim/):

- at most one request per second, shared by both searches;
- no search while typing: addresses are searched when Enter is pressed;
- car parks are searched only when the visitor asks for them.

Addresses are limited to Spain and returned in the page language. The [Overpass API](https://overpass-api.de/) was considered for car parks, but its public server was overloaded and its mirrors failed during testing.

### OpenStreetMap tiles

The base map uses the standard OpenStreetMap tiles under the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).

## Run locally

Requires Node.js 22 or later.

```bash
npm ci
npm run dev       # development server on http://localhost:5173
npm run check     # types, lint, formatting and tests
npm run build     # static build in dist/
npm run preview   # serves the build
```

No keys or environment variables are needed: every service used is public and allows browser requests.

## Deployment

`.github/workflows/deploy-demo.yml` publishes the demo in `demos/ZBE_Spain/` of [RaulEstevezA.github.io](https://github.com/RaulEstevezA/RaulEstevezA.github.io):

1. It runs on every push to `main` that changes the pages, the source or the build configuration, and by hand from the Actions tab.
2. It installs with `npm ci` and runs `npm run check` and `npm run build`. If anything fails, nothing is published.
3. It checks that each built page contains the Cloudflare Web Analytics beacon exactly once.
4. It copies `dist/` with `rsync --delete` and commits only when something changed, retrying the push up to three times.

It needs the Actions secret `PORTFOLIO_DEPLOY_TOKEN`, a token with write access to the website repository only.

## Known limitations

- Personal exemptions (residents, permits, historic vehicles, people with reduced mobility) and vehicles other than passenger cars are not assessed.
- Public holidays are treated as working days.
- Zones with conditions do not cut the route. For example, Madrid's Distrito Centro only lets labels B and C in to reach a car park, so the demo flags it instead of deciding.
- The stop point marks where the zone begins. It may fall on a motorway junction where stopping is not possible.
- Car parks come from OpenStreetMap and are not checked: access, price, hours and spaces may be missing or out of date. Their distance is measured in a straight line from the stop point, not by road.
- Corridors are detected geometrically. A road along a narrow gap between two zones counts as a corridor even if it is not an excluded road.
- OSRM's demo server and Nominatim are shared public services: they may be slow or refuse requests at busy times.
- OpenStreetMap only publishes light tiles, which are inverted with CSS for the dark theme.

## Data use and attribution

- Zones: [Atlas ZBE](https://atlaszbe.es), licensed under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Atlas ZBE includes data from the DGT and city councils; the credits it publishes with the data are listed in the map's "Sources and licences" section.
- Routes: [OSRM](https://project-osrm.org/), on OpenStreetMap data.
- Addresses and car parks: [Nominatim](https://nominatim.org/), on OpenStreetMap data.
- Base map and map data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/).
- Map library: [Leaflet](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE), BSD-2-Clause license. Geographic functions: [Turf](https://github.com/Turfjs/turf/blob/master/LICENSE), MIT license.

ZBE Spain has no affiliation with the DGT, Atlas ZBE or any city council. Always check the official rules of each city council.

## Possible improvements

- Measure the distance to each car park by road and offer to set it as the destination.
- Place the stop point at the last exit before the zone instead of at the boundary.
- Take public holidays into account in rules that depend on the day.
- Let visitors choose how zones with conditions are treated.

## License

This project is available under the [MIT License](./LICENSE).

[Back to the main README](./README.md)
