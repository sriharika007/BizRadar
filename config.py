"""Single place for areas, business types, OSM tags and cache settings."""
import os, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
# On a host such as Vercel the project is read-only. Only the temporary folder can be written to, and it is emptied often.
HOSTED = bool(os.getenv("VERCEL")) or not os.access(HERE, os.W_OK)
SCRATCH = Path(tempfile.gettempdir()) / "bizradar"

# Each centre is a house in the main market street, so that a visit starts where the shops are.
AREAS = {
    "ghatkesar": {"name": "Ghatkesar", "lat": 17.45003, "lon": 78.68244, "zoom": 14, "radius": 2000},
    "narapally": {"name": "Narapally", "lat": 17.41369, "lon": 78.64058, "zoom": 14, "radius": 2000},
}
RADII = (2000, 1000, 500)


# Each business type is a list of (OSM key, regex that the value must match).
def _t(name, *rules, note=None):
    return {"name": name, "rules": list(rules), "note": note}


# Names and notes are repeated in frontend/src/data/business.ts. A test checks that they agree.
BUSINESS = {
    "cafe": _t("Cafe", ("amenity", "^cafe$")),
    "restaurant": _t("Restaurant", ("amenity", "^restaurant$")),
    "tiffin": _t("Tiffin centre", ("amenity", "^(restaurant|fast_food)$"),
                 note="The maps have no label for tiffin centres, so these are restaurants and fast-food outlets: possible competitors only."),
    "stationery": _t("Stationery shop", ("shop", "^stationery$")),
    "bakery": _t("Bakery", ("shop", "^bakery$")),
    "grocery": _t("Grocery store", ("shop", "^(convenience|grocery)$")),
    "pharmacy": _t("Pharmacy", ("amenity", "^pharmacy$")),
    "gym": _t("Gym", ("leisure", "^fitness_centre$")),
    "clinic": _t("Medical clinic", ("amenity", "^clinic$")),
    "supermarket": _t("Supermarket", ("shop", "^supermarket$")),
    "juice": _t("Juice shop", ("amenity", "^juice_bar$"), ("cuisine", "juice"),
                note="Juice shops are labelled unevenly on the maps, so these are possible matches only."),
}

DEMAND = {
    "colleges": [("amenity", "^(college|university)$")],
    "schools": [("amenity", "^school$")],
    "hostels": [("tourism", "^hostel$"), ("building", "^dormitory$"), ("amenity", "^student_accommodation$")],
    "offices": [("office", ".")],
    "transport": [("highway", "^bus_stop$"), ("amenity", "^bus_station$"), ("railway", "^(station|halt)$")],
}

SHOPS = [("shop", "."), ("amenity", "^(restaurant|cafe|fast_food|bank|atm|pharmacy|fuel|hospital|clinic|dentist|marketplace)$")]

OVERPASS_URL = os.getenv("OVERPASS_URL", "https://overpass-api.de/api/interpreter")
USER_AGENT = os.getenv("OVERPASS_USER_AGENT", "BizRadarAI-hackathon/1.0")
TIMEOUT_SECONDS = float(os.getenv("OVERPASS_TIMEOUT", "40"))
# A host forgets its searches often, so the ones that come with the project stay in use for a month there.
CACHE_HOURS = float(os.getenv("CACHE_HOURS", "720" if HOSTED else "24"))

# Buildings, streets and named shops. The newest release is looked up; this one is used if that fails.
OVERTURE_CATALOG = "https://stac.overturemaps.org"
OVERTURE_TILES = "https://tiles.overturemaps.org"
OVERTURE_RELEASE = "2026-12-16.0"
# Overture rates how likely a listed shop is to exist, from 0 to 1. Small shops here often get 0.3.
OVERTURE_MIN_CONFIDENCE = 0.25
