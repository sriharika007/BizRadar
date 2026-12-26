import asyncio, json, math, os, re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

try:
    from . import accounts, config, overture, store
except ImportError:
    import accounts, config, overture, store

# Searches that come with the project, and the folder where new ones are kept. They are the same unless the project is read-only.
BUNDLED = config.HERE / "cache"
CACHE_DIR = config.SCRATCH / "cache" if config.HOSTED else BUNDLED
SITE = config.HERE.parent / "frontend" / "out"
app = FastAPI(title="BizRadar AI map API")
app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=5)
app.include_router(accounts.router)


def matches(tags, rules):
    return any(re.search(pattern, tags.get(key, "")) for key, pattern in rules)


def build_query(lat, lon, radius):
    """One question for everything the site can show, so changing the business type needs no new search."""
    rules = [r for b in config.BUSINESS.values() for r in b["rules"]] + [r for g in config.DEMAND.values() for r in g] + config.SHOPS
    # A key that is wanted with any value covers the narrower rules for that key.
    whole = {k for k, p in rules if p == "."}
    wanted = dict.fromkeys((k, p) for k, p in rules if p == "." or k not in whole)
    around = f"(around:{radius},{lat:.6f},{lon:.6f})"
    parts = [f'nwr["{k}"]{around};' if p == "." else f'nwr["{k}"~"{p}"]{around};' for k, p in wanted]
    return f"[out:json][timeout:30];({''.join(parts)});out center;"


def distance_m(lat1, lon1, lat2, lon2):
    r = math.pi / 180
    a = math.sin((lat2 - lat1) * r / 2) ** 2 + math.cos(lat1 * r) * math.cos(lat2 * r) * math.sin((lon2 - lon1) * r / 2) ** 2
    return round(12742000 * math.asin(math.sqrt(a)))


def parse(elements, business_type, lat, lon):
    groups = {"competitors": config.BUSINESS[business_type]["rules"], **config.DEMAND, "shops": config.SHOPS}
    found = {name: {} for name in groups}
    for el in elements:
        tags = el.get("tags") or {}
        point = el if "lat" in el else el.get("center") or {}
        if not isinstance(point.get("lat"), (int, float)) or not isinstance(point.get("lon"), (int, float)):
            continue
        address = tags.get("addr:full") or ", ".join(
            tags[k] for k in ("addr:housenumber", "addr:street", "addr:suburb", "addr:city", "addr:postcode") if tags.get(k))
        for name, rules in groups.items():
            if matches(tags, rules):
                found[name][(el["type"], el["id"])] = {
                    "id": el["id"], "type": el["type"], "name": tags.get("name") or tags.get("name:en") or "",
                    "category": business_type if name == "competitors" else name,
                    "kind": tags.get("shop") or tags.get("amenity") or "",
                    "lat": point["lat"], "lon": point["lon"],
                    "distance_m": distance_m(lat, lon, point["lat"], point["lon"]), "address": address,
                    # Overture says how likely it is that a place is still there. People put the others on the map by hand.
                    "sure": el.get("confidence", 1) >= 0.5,
                }
    return {name: sorted(items.values(), key=lambda p: p["distance_m"]) for name, items in found.items()}


class OverpassError(Exception):
    pass


async def call_overpass(query):
    try:
        async with httpx.AsyncClient(timeout=config.TIMEOUT_SECONDS) as client:
            reply = await client.post(config.OVERPASS_URL, data={"data": query}, headers={"User-Agent": config.USER_AGENT})
    except httpx.TimeoutException:
        raise OverpassError("OpenStreetMap search timed out.")
    except httpx.HTTPError:
        raise OverpassError("Could not reach OpenStreetMap search.")
    if reply.status_code == 429:
        raise OverpassError("OpenStreetMap search is busy. Wait a minute, then try again.")
    if reply.status_code != 200:
        raise OverpassError(f"OpenStreetMap search failed (HTTP {reply.status_code}).")
    try:
        body = reply.json()
        elements = body["elements"]
    except (ValueError, KeyError, TypeError):
        raise OverpassError("OpenStreetMap search returned an unreadable reply.")
    # Overpass can report its own timeout with HTTP 200; that is not an empty result.
    if re.search("error|timed out|out of memory", body.get("remark", ""), re.I):
        raise OverpassError("OpenStreetMap search did not finish.")
    return elements


def read_cache(path):
    try:
        saved = json.loads(path.read_text(encoding="utf-8"))
        return saved if {"retrieved_at", "elements", "complete"} <= saved.keys() else None
    except (OSError, ValueError, AttributeError):
        return None


def newest(path):
    """The saved file itself, or the one that came with the project."""
    return path if path.exists() else BUNDLED / path.name


def write_cache(path, data):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    os.replace(temp, path)


def age_seconds(saved):
    return (datetime.now(timezone.utc) - datetime.fromisoformat(saved["retrieved_at"])).total_seconds()


# Two visitors asking about the same place at once should cost OpenStreetMap one search.
_searching = defaultdict(asyncio.Lock)


async def places_around(lat, lon, radius, refresh):
    """Everything mapped in the circle: (saved search, whether it came from the cache, warning)."""
    path = CACHE_DIR / f"places_{lat:.5f}_{lon:.5f}_{radius}.json"
    async with _searching[path.name]:
        saved = read_cache(newest(path))
        if saved and not refresh and saved["complete"] and age_seconds(saved) < config.CACHE_HOURS * 3600:
            return saved, True, None
        shops, elements = await asyncio.gather(
            asyncio.to_thread(overture.shops_around, lat, lon, radius), call_overpass(build_query(lat, lon, radius)), return_exceptions=True)
        if isinstance(elements, OverpassError):
            if saved:
                return saved, True, f"Showing cached data. {elements}"
            raise elements
        complete = isinstance(shops, list)
        saved = {"retrieved_at": datetime.now(timezone.utc).isoformat(), "complete": complete,
                 "elements": await asyncio.to_thread(overture.add_new, elements, shops) if complete else elements}
        await asyncio.to_thread(write_cache, path, saved)
        return saved, False, None if complete else "Only OpenStreetMap answered, so many shops are missing. Search again in a minute."


@app.get("/areas")
def areas():
    return config.AREAS


@app.get("/area-analysis")
async def area_analysis(area: str, business_type: str, radius_m: int = Query(None, ge=100, le=5000),
                        lat: float = Query(None, ge=-90, le=90), lon: float = Query(None, ge=-180, le=180),
                        refresh: bool = False):
    if area not in config.AREAS:
        raise HTTPException(404, "Unknown area.")
    if business_type not in config.BUSINESS:
        raise HTTPException(422, "Unknown business type.")
    if (lat is None) != (lon is None):
        raise HTTPException(422, "Send both lat and lon, or neither.")
    info = config.AREAS[area]
    lat, lon = (lat, lon) if lat is not None else (info["lat"], info["lon"])
    radius = radius_m or info["radius"]
    about = {"area": info["name"], "business_type": business_type, "radius_m": radius, "center": {"lat": lat, "lon": lon}}
    try:
        saved, cached, warning = await places_around(lat, lon, radius, refresh)
    except OverpassError as error:
        return {**about, "competitor_count": None, "competitors": [], "shops": [], "demand_indicators": {k: [] for k in config.DEMAND},
                "source": "unavailable", "retrieved_at": None, "error": str(error)}

    found = parse(saved["elements"], business_type, lat, lon)
    competitors, shops = found.pop("competitors"), found.pop("shops")
    result = {**about, "competitor_count": len(competitors), "competitors": competitors, "demand_indicators": found, "shops": shops,
              "source": "cached" if cached else "live", "retrieved_at": saved["retrieved_at"]}
    if cached:
        result["cache_age_seconds"] = age_seconds(saved)
    if warning:
        result["warning"] = warning
    return result


# Towns are large and change slowly, so one download at a time is enough, and only the newest are kept.
_building = asyncio.Lock()
KEPT_TOWNS = 40


@app.get("/town")
async def town(lat: float = Query(ge=-85, le=85), lon: float = Query(ge=-180, le=180)):
    """Every building and street within 3 km. Nearby spots share an answer, which says where its centre is."""
    lat, lon = round(lat, 2), round(lon, 2)
    path = CACHE_DIR / f"town_{lat:.2f}_{lon:.2f}.json"
    async with _building:
        if not newest(path).exists():
            try:
                found = await asyncio.to_thread(overture.town_around, lat, lon)
            except overture.OvertureError as error:
                raise HTTPException(503, str(error)) from error
            await asyncio.to_thread(write_cache, path, found)
            for old in sorted(CACHE_DIR.glob("town_*.json"), key=lambda p: p.stat().st_mtime)[:-KEPT_TOWNS]:
                old.unlink(missing_ok=True)
    # A browser keeps a town for a day, and a host that shares answers between visitors for a week.
    return FileResponse(newest(path), media_type="application/json", headers={"Cache-Control": "public, max-age=86400, s-maxage=604800"})


class Site(StaticFiles):
    """The built website. Files under _next have their version in the name, so browsers may keep them for good."""

    def lookup_path(self, path):
        found = super().lookup_path(path)
        folder, _, name = path.replace("\\", "/").rpartition("/")
        if found[1] is None and name.startswith("__next.") and name.endswith(".txt"):
            # Pages fetch the next page early as __next.check.__PAGE__.txt. Built on Windows,
            # that file is saved as __next.check/__PAGE__.txt instead.
            return super().lookup_path(f"{folder}/__next.{name[7:-4].replace('.', '/')}.txt")
        return found

    async def get_response(self, path, scope):
        reply = await super().get_response(path, scope)
        lasting = path.replace("\\", "/").startswith("_next/static/") and reply.status_code == 200
        reply.headers["Cache-Control"] = "public, max-age=31536000, immutable" if lasting else "no-cache"
        reply.headers["X-Content-Type-Options"] = "nosniff"
        reply.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return reply


if SITE.is_dir():
    app.mount("/", Site(directory=SITE, html=True))
elif config.HOSTED:
    @app.get("/")
    def running():
        kept = "kept in the database" if store.lasting() else "NOT kept. Add a database, so that people can log in again later"
        return PlainTextResponse(f"The BizRadar API is running.\nAccounts are {kept}.\n")
else:
    @app.get("/")
    def not_built():
        return PlainTextResponse("The website is not built yet. In the frontend folder run: npm install, then npm run build. Then restart this server.", 503)
