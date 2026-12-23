# Diorama

A 3D map of transit in Canadian cities, moving to published timetables.

| City | Rail and water | Buses | Live corrections | Timetable ends |
|---|---|---|---|---|
| Vancouver | SkyTrain, SeaBus, West Coast Express | TransLink | buses | April 18, 2027 |
| Montréal | métro, REM, exo trains | STM, exo, Laval (STL), Longueuil (RTL) | none (needs a key) | March 21, 2027 (REM December 31, 2026; Laval March 19) |
| Toronto | subway, Lines 5 and 6, streetcars, GO, UP Express | TTC, GO, Mississauga (MiWay), Brampton, Durham, Hamilton | all buses except GO, and streetcars | January 2, 2027 |
| Calgary | CTrain | Calgary Transit | buses | March 14, 2027 |
| Edmonton | Capital, Metro and Valley lines | ETS and regional partners | buses | February 6, 2027 |
| Ottawa and Gatineau | O-Train Lines 1, 2 and 4 | OC Transpo, STO | none (needs keys) | January 20, 2027 |
| Waterloo Region | ION | Grand River Transit | ION and buses | April 25, 2027 |

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run build    # the finished site, in dist/

The front page is `index.html`, the map is `map.html`, and `404.html` is for addresses that lead nowhere. Both start with Vancouver the first time and with the last city you looked at after that. On the front page, each city's name opens its map.

## Links
The map's address always says what you are looking at, so a copied link or a reload brings it back, and Back and Forward step through what you opened.

| In the address | Meaning |
|---|---|
| `city=toronto` | `vancouver`, `calgary`, `edmonton`, `waterloo`, `toronto`, `ottawa` or `montreal` |
| `ride=expo` | gets on board one of the rides in `src/cities.js`, now or the next time it runs |
| `ride=all` | starts cinematic mode |
| `line=`, `station=`, `stop=`, `trip=`, `view=` | what is chosen, and from where a vehicle is followed |
| `map=15.5/49.26/-123.07/-28/65` | zoom, latitude, longitude, direction and tilt |
| `day=2026-12-24&time=08:00` | a moment other than now |
| `weather=snow` | `clear`, `rain`, `snow` or `current`; without it, the look you chose last |
| `lang=fr` | the language |

If a link asks for a day the timetable doesn't cover, the map says so and shows the nearest day it can. A trip or stop that no longer exists is left out, and the city opens.

## Live corrections
Press **Now**. Only Vancouver needs a key: get one from https://www.translink.ca/developer, copy `.env.example` to `.env.local`, paste the key and restart.
Without it, Vancouver has no live reports: the server says so once when it starts, and the map says that live reports aren't available right now.
The key stays on the local server, which asks each feed at most once every 90 seconds and only answers this site's own pages. That keeps to TransLink's 1,000 requests a day only as long as a single server does the asking.
A report says how far a vehicle is behind or ahead of its timetable, and the map shows it there until the next report, for up to 15 minutes. A vehicle that turns out to be further back waits instead of driving backwards. A train is put right at its stops, and on the way it only goes a little slower or faster. A bus that is more than 3 minutes off, or a train more than 4, is moved at once. Reports are left out when they are over an hour off the timetable, away from the route, or from a vehicle that is waiting to start its trip.

## Finding things
Press **/** or the search button, then type a line, a station, a street corner or the number on a stop or platform. Accents, dashes and "St" or "Street" make no difference. The stops around one corner, or the bays of one exchange, are a single result with all their departures.
**Lines** shows one kind of transit, or one line, at a time. On a phone, a card shows the time along its top. Swipe it down to leave just its name and see the map.
The bar at the bottom says how many vehicles are moving, which colour is which, and whether you are seeing live reports or the timetable. Point at the graph to see the same for another time of day.

## Moving around
- Turn the map: swipe sideways with two fingers on a trackpad, use the turn buttons, or right-drag. Hold Option (Alt) while scrolling to tilt too.
- Follow a vehicle from above, at street level or from the driver's view. Drag to look around, scroll or pinch to zoom, arrow keys also work.
- The city's menu lists a few rides to try. If none of those vehicles is out there now, the map offers the next one and moves the clock to it. At the end of a trip it offers the next.

The rides are listed for each city in `src/cities.js`, with the line, the direction and the place to get on. `npm test` checks that each one runs.

## Cinematic mode
**Cinematic mode**, in the city's menu under the rides, plays those rides by itself with nothing else on the screen. In between it shows the city and its parts from above, and follows other vehicles that are out just then. A ride lasts up to two and a half minutes and is seen through one camera after another, only where each of them has something to show. No ride comes back within eight minutes and no line within ten as long as there is anything else to see. At night it follows whatever still runs, and when nothing does, it stays above the city and says when the next departure is. It works live as well as at any other time.
Move the mouse to see the caption and the button to leave. A click, a touch or any key ends it, and the map stays where it was. The screen stays awake for as long as it plays, in browsers that allow it.
`src/rides.js` decides what comes next and `src/cinema.js` shows it. For each ride, `shots` in `src/cities.js` says which cameras to use, the best one first, and from how many metres before its spot until how many after it.

## Weather
The cloud button offers four looks: clear, rain, snow and the current weather. They change colours, light and what falls at street level, never where a vehicle is. A look stays until you choose another.
**Current weather** comes from Environment and Climate Change Canada. The browser asks it directly, without a key, every 10 minutes while that look is chosen or the weather menu is open. After a request that fails it waits 1 minute, then 2, 4 and so on up to 10, because the service counts the requests of all visitors together. The sky is the one reported by a station in or near the city, mostly at its airport. The ground is only white where a station measured snow on it. If the report is more than two hours old, or the map is set more than an hour from now, the map shows clear weather and says why. There is no past weather and no forecast.
The two stations for each city are in `src/cities.js`. What a report turns into, and the colours of every look, are in `src/weather.js`. A computer that can't keep up stops drawing rain and snow in the air and keeps the colours.

## English and French
English is written in place, in the pages and the code. `src/french.js` holds the French, looked up by the English text, so after changing any wording update it there too. `npm test` lists whatever is missing or left over.
A first visit follows the browser's language, `?lang=fr` or `?lang=en` chooses one, and the choice is remembered. Names of stops and routes stay as each agency publishes them.

## Refreshing the timetables
Unzip each agency's file into the `data/` folder named in `tools/build_data.py`, move the `first` date there, then run `npm run data`, which also counts the vehicles moving through each day (`tools/figures.js`).
The last day is found in the files: it is the last one on which the city's main agency runs. If a smaller agency's file ends sooner, the app says so from that day on.
When an agency publishes its next timetable separately, put it in a folder of its own and list it with a year after the prefix, as with `longueuil:2027:`. `data/longueuil` holds the one that ends on January 3, 2027. After that day it can go, and `longueuil_2027` can take its place.
Then run `npm test`, which takes the days it checks from the new timetables. Once the site is online, run `npm run check -- https://the-site`: it says for each city how long the timetable still lasts and whether the live reports fit it, and what needs attention. With a date at the end, as in `npm run check -- https://the-site 2027-01-02`, it says what it would find on that day.
Gatineau’s STO asks for the date of its file to be shown. Type it into `src/cities.js` and `src/french.js` when you refresh `data/gatineau`.
The front page describes one day, Tuesday, December 22, 2026. The date is typed into `index.html` and, for the French page, `src/french.js`. The numbers are typed into `index.html` and `src/landing.js`. `npm test` checks them while the timetables still cover that day.

| Folder | Source |
|---|---|
| `gtfs` | https://gtfs-static.translink.ca/gtfs/google_transit.zip |
| `ttc` | https://open.toronto.ca/dataset/merged-gtfs-ttc-routes-and-schedules/ |
| `go`, `up` | https://www.gotransit.com/en/partner-with-us/software-developers |
| `exo_*` | https://exo.quebec/fr/a-propos/donnees-ouvertes |
| `calgary` | https://data.calgary.ca (Calgary Transit Scheduling Data) |
| `edmonton` | https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/GTFS/gtfs.zip |
| `ottawa` | https://oct-gtfs-emasagcnfmcgeham.z01.azurefd.net/public-access/GTFSExport.zip |
| `waterloo`, `ion` | https://webapps.regionofwaterloo.ca/api/grt-routes/api/staticfeeds/1 and /2 |
| `miway` | https://www.miapp.ca/GTFS/google_transit.zip |
| `brampton` | https://www.arcgis.com/sharing/rest/content/items/a355aabd5a8c490186bdce559c9c75fb/data |
| `durham` | https://maps.durham.ca/OpenDataGTFS/GTFS_Durham_TXT.zip |
| `hamilton` | https://opendata.hamilton.ca/GTFS-Static/google_transit.zip |
| `laval` | https://www.stlaval.ca/datas/opendata/GTF_STL.zip |
| `longueuil` | https://www.rtl-longueuil.qc.ca/donnees-ouvertes (choose the file covering your dates) |
| `gatineau` | https://contenu.sto.ca/GTFS/GTFS.zip |
| `stm` | https://www.stm.info/a-propos/documents-donnees/donnees-ouvertes |
| `rem` | https://donnees.artm.quebec/catalogue/dataset/offres-de-service-planifie-du-reseau-express-metropolitain |

## Putting it online
`public/data` is not in the repository, so the site is built on the computer that has the timetables, with `npm run build`, and `dist/` is uploaded. Besides the pages it holds the cities' files, packed and with a mark of their content in their names, and the licences. Any host for static files will do, if it can do this:
- Send these headers with every file, the scripts too:

      Content-Security-Policy: default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://tiles.openfreemap.org https://api.weather.gc.ca; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
      Referrer-Policy: strict-origin-when-cross-origin
      X-Content-Type-Options: nosniff
      Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), screen-wake-lock=(self)

- Let browsers keep `assets/` and `data/` for a year, since a changed file gets a new name, and ask for the pages (`.html`) afresh each time.
- Compress text. The `.bin` files in `data/` are packed already and are sent as they are, without a `Content-Encoding`.
- Answer addresses that don't exist with `404.html` and the status 404.

Keep the last release's `assets/` and `data/` for a while, for those who still have the old page open.
Live reports need a small server that answers `/api/live/<city>` as `tools/live-proxy.js` does, one for all visitors. It doesn't exist yet. Without it the map says that live reports aren't available right now, and everything else works.

## What is approximate
- Positions between stops are estimated. Many agencies publish train times in whole minutes, so I choose the moment within each minute that makes the trip as even as possible. Trains start, brake and cruise at the usual rates and top speed of their line, and only go faster where the timetable leaves no other way. They still stop at every station within the published minute.
- No timetable says which train runs which trip. Where a line has several models, each turns up about as often as its share of the fleet, and some of those shares are estimates. Colours and proportions are drawn from photos.
- Trains follow the tracks mapped in OpenStreetMap, one for each direction. Which platform they use at a large station is a guess. Where only one of two light rail tracks is mapped, the other is drawn beside it.
- Track heights come from OpenStreetMap tunnel, bridge and level tags, not surveyed depths.
- Buildings have their mapped outlines and heights. Windows, shop fronts, platforms and stop signs are drawn by the app.
- Some stations are mapped as one solid building, so a train can disappear inside. Eight of them are left out (`SHELLS` in `src/basemap.js`), and three buildings above the tracks are only drawn from a few metres up (`RAISED`). The others share their number in the map data with neighbouring buildings, which would go with them.
- Vehicles are enlarged when zoomed out so they stay visible. Up close they are close to real size.
- Vehicles appear when a trip starts and disappear when it ends, so layovers are not shown.
- The current weather is one report for the whole map. It can be raining downtown and dry at the airport.

Track data and base map: OpenStreetMap contributors (ODbL), OpenMapTiles, OpenFreeMap. Weather: Environment and Climate Change Canada, NAV CANADA. The build writes two files with the licences: `licences.txt` for the software and `data/licence.txt` for the track data.
