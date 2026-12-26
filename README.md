# BizRadar AI

Test a shop location before you sign the lease. Pick an area and a business type, see the mapped competitors and demand around it, and check whether the budget can survive a bad month. When information is missing, BizRadar says so instead of guessing.

## Run it

**Windows, quick start:** double-click `start.bat`. It needs Python 3.10 or newer and the internet, sets itself up the first time, and opens http://localhost:8000. `frontend/out` holds the built site, so Node is not needed just to run it.

**By hand, or to change the site:**

You need Python 3.10 or newer (tested on 3.13) and Node 22.6 or newer.

    python -m pip install -r backend/requirements.txt
    cd frontend
    npm install
    npm run build
    cd ..
    python -m uvicorn backend.main:app --port 8000

Open http://localhost:8000. The Python server hands out both the site and its API, so one command is enough after the first build. Run `npm run build` again whenever something in `frontend/` changes.

**To put it on the internet with Vercel:** follow [DEPLOY.md](DEPLOY.md).

## Before you present

1. Save fresh map data, so the demo does not depend on the free OpenStreetMap search server:

        python backend/prefetch.py

   This covers Ghatkesar and Narapally: every place around them and both 3D towns. Saved searches count as fresh for 24 hours. After that the server asks again, and falls back to the saved copy if the search fails.

2. Stay online. The map pictures, the satellite ground and place search come from the internet.

3. A demo that works in three minutes:

   1. Log in, or press "Try it without an account".
   2. Choose a tiffin centre in Narapally. The map shows the competitors and the score.
   3. Press "Explore in 3D". Click the picture and move the mouse to look around, W A S D to walk, F to fly. On a phone, push the circle to walk and drag the picture to look.
   4. Press "Competitors" to visit them one by one, or "Best spot" to fly to the best score nearby.
   5. Press "Place my shop". Choose the size, colour and name, then click any ground or wall. The round map opens the whole town, where a shop can be placed too.
   6. Go on to Money, press "Try example figures", and look at the bad month. Result has it all on one page.

4. Say "mapped on OpenStreetMap and Overture Maps", not "all the shops in the area". Some shops are on neither.

## What is in it

| Step | What it does |
| --- | --- |
| Log in | Accounts with a password, or a guest visit that is kept for 3 days. Spots are saved to the account |
| Map | 11 business types, competitors with distance, demand around them, and a score with every factor shown |
| Explore in 3D | The real streets and building outlines as a town to walk or fly through, with a shop to place anywhere |
| Money | Opening budget, highest safe rent, customers needed to break even, and a bad month |
| Result | What to do next, the papers to look into, and one page to print |

Scout, the assistant, answers from the plan by fixed rules. It is not a language model.

### What is real in the 3D town

Streets, building outlines and shops come from OpenStreetMap and Overture Maps, the ground from Esri satellite pictures. Most building heights are estimates. Walls, trees, people and traffic are drawn by us and count for nothing in the score. The size of a placed shop does not change the score either.

### How finely the 3D town is drawn

When the town opens, a short test measures how fast the device draws, and picks high, medium or low quality. The town, the light and the tools are the same on all three. Lower levels show fewer people and plants far away and draw fewer dots. The bar at the top says which one is in use. If a device still falls behind, the picture gets a little softer until it runs smoothly.

### Accounts

Accounts live in one SQLite file next to the server, or in Postgres when `DATABASE_URL` is set. Passwords are stored as salted scrypt hashes. There is no "forgot password" and no Google sign-in yet.

### The location score

| Factor | Weight |
| --- | --- |
| Demand: colleges, hostels, offices | 30 |
| Competition against that demand | 25 |
| Walk to the nearest stop | 20 |
| Money available against the opening cost | 15 |
| Match between the trade and its customers | 10 |

No score is shown while less than 70% of this is known. "None mapped" counts as unknown, never as an advantage. Customer match exists for some trades only; the others leave it out. The rules are in `frontend/src/lib/plan/score.ts`.

### Check before relying on it

The papers step is a starting list, not legal advice. Rules and offices change, so confirm each item with the office concerned. Opening costs and customer matches are assumptions, labelled as such in the app.

## Work on it

Run the API and the site separately, in two terminals:

    python -m uvicorn backend.main:app --port 8000 --reload
    cd frontend && npm run dev

The site is then on http://localhost:3000 and passes API calls to port 8000. Set `API_URL` if the API runs elsewhere.

    python -m pip install -r backend/requirements-dev.txt
    python -m pytest backend        API tests
    cd frontend
    npm test                        scoring, money and Scout tests
    npm run typecheck
    npm run lint

| Folder | Holds |
| --- | --- |
| `backend/` | FastAPI server, accounts, map searches, saved searches in `cache/`, `vercel.json` |
| `frontend/src/data/` | Business types, areas, legal items, shop sizes and colours, assumptions |
| `frontend/src/lib/plan/` | Score, money and findings |
| `frontend/src/lib/scout/` | Scout's answers |
| `frontend/src/lib/map/`, `lib/world/` | The flat map and the 3D town |
| `frontend/src/components/` | `ui` primitives, `shared` parts, `sections` of the first page, `check` steps, `world` for the 3D town |

Areas and business types are named in both `backend/config.py` and `frontend/src/data/`. A test fails if they stop agreeing.

The still pictures come from the 3D scene. `frontend/scripts/render-pictures.py` explains how to draw them again after changing it.

### Settings

Environment variables for the server, all optional:

| Name | Default | Use |
| --- | --- | --- |
| `OVERPASS_URL` | `https://overpass-api.de/api/interpreter` | OpenStreetMap search server |
| `OVERPASS_USER_AGENT` | `BizRadarAI-hackathon/1.0` | How the server introduces itself to it |
| `OVERPASS_TIMEOUT` | `40` | Seconds to wait |
| `CACHE_HOURS` | `24`, on Vercel `720` | How long a saved search counts as fresh |
| `DATABASE_URL` | none | A Postgres database for the accounts. Without it they go into a SQLite file |
| `BIZRADAR_DB` | `backend/data/bizradar.db` | Where that SQLite file is |

The website needs one setting, and only on Vercel: `BACKEND_URL`, the address of the backend project.

Map data © OpenStreetMap contributors and Overture Maps Foundation. Satellite pictures © Esri, Maxar.
