"""Save real map results and the 3D towns for the demo. Run once: python backend/prefetch.py"""
import asyncio

import config
from main import area_analysis, town

# The website asks for a whole town at once. Keep this the same as REACH in frontend/src/lib/places.ts.
REACH = 3700


async def run():
    for i, (area, info) in enumerate(config.AREAS.items()):
        if i:
            await asyncio.sleep(5)  # be polite to the free server
        lat, lon = round(info["lat"], 2), round(info["lon"], 2)
        r = await area_analysis("ghatkesar", "tiffin", radius_m=REACH, lat=lat, lon=lon, refresh=True)
        places = len(r["shops"]) + sum(map(len, r["demand_indicators"].values()))
        print(info["name"], r["source"], places, "places", r.get("error") or r.get("warning") or "")
        await town(lat, lon)
        print(info["name"], "3D town saved")

asyncio.run(run())
