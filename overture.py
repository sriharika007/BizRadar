"""The town around a spot, from Overture Maps: buildings, streets, water, greenery and named shops.

Overture joins OpenStreetMap with building outlines that Google and Microsoft traced from
satellite photos, and with shops listed by Meta, Microsoft and others. Few buildings here
have a known height, so the rest get an estimate from the size of the outline. The website
says so.
"""
import gzip
import json
import math
import re
import struct
import zlib
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from functools import lru_cache
from itertools import product

import httpx
from pmtiles.reader import Reader

try:
    from . import config
except ImportError:
    import config

REACH = 3000  # metres around the spot
UNIT = 0.5  # metres in one step of the numbers sent to the browser
SMALLEST = 12  # square metres
EARTH = 40_075_016.686
FLOOR = 3.2


class OvertureError(Exception):
    pass


# Reading vector tiles

def numbers(data):
    """The packed whole numbers of a vector tile."""
    out, value, shift = [], 0, 0
    for byte in data:
        value |= (byte & 0x7F) << shift
        if byte & 0x80:
            shift += 7
        else:
            out.append(value)
            value = shift = 0
    return out


def fields(data):
    """(field number, value) for each entry of a protobuf message."""
    at, end = 0, len(data)

    def number():
        nonlocal at
        value = shift = 0
        while True:
            byte = data[at]
            at += 1
            value |= (byte & 0x7F) << shift
            if byte < 0x80:
                return value
            shift += 7

    while at < end:
        key = number()
        kind = key & 7
        if kind == 0:
            yield key >> 3, number()
            continue
        size = number() if kind == 2 else 8 if kind == 1 else 4
        yield key >> 3, data[at:at + size]
        at += size


def text(value):
    """A property value as Python knows it. Only the kinds used here."""
    for number, raw in fields(value):
        if number == 1:
            return raw.decode()
        if number in (4, 5):
            return raw
        if number == 7:
            return bool(raw)
        if number in (2, 3):
            return struct.unpack("<f" if number == 2 else "<d", raw)[0]
    return None


def lines(commands):
    """The corners of each point group, line or ring, in tile units."""
    x = y = at = 0
    line = []
    while at < len(commands):
        command, times = commands[at] & 7, commands[at] >> 3
        at += 1
        if command == 7:
            continue
        if command == 1 and line:
            yield line
            line = []
        for _ in range(times):
            dx, dy = commands[at], commands[at + 1]
            at += 2
            x += (dx >> 1) ^ -(dx & 1)
            y += (dy >> 1) ^ -(dy & 1)
            line.append((x, y))
    if line:
        yield line


def area(ring):
    return sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1])) / 2


def features(tile, wanted, keep):
    """(layer, properties, shapes in 0..1 of the tile) for everything in the wanted layers."""
    for number, layer in fields(tile):
        if number != 3:
            continue
        name, extent, keys, values, found = "", 4096, [], [], []
        for kind, value in fields(layer):
            if kind == 1:
                name = value.decode()
            elif kind == 2:
                found.append(value)
            elif kind == 3:
                keys.append(value.decode())
            elif kind == 4:
                values.append(value)
            elif kind == 5:
                extent = value
        if name not in wanted:
            continue
        for feature in found:
            tags, shape = [], []
            for kind, value in fields(feature):
                if kind == 2:
                    tags = numbers(value)
                elif kind == 4:
                    shape = numbers(value)
            about = {keys[k]: text(values[v]) for k, v in zip(tags[::2], tags[1::2]) if keys[k] in keep}
            yield name, about, [[(x / extent, y / extent) for x, y in line] for line in lines(shape)]


class Atlas:
    """The newest release, read one tile at a time."""

    def __init__(self, client):
        self.client = client
        self.release = self.latest()

    def latest(self):
        """Overture deletes old releases after a while, so ask which one is current."""
        try:
            links = self.client.get(f"{config.OVERTURE_CATALOG}/catalog.json").raise_for_status().json()["links"]
            return max(link["href"].split("/")[-2] for link in links if link["rel"] == "child")
        except (httpx.HTTPError, KeyError, IndexError, ValueError):
            return config.OVERTURE_RELEASE

    def tiles(self, theme, zoom, lat, lon, reach):
        """(column, row, data) of each tile that touches the circle."""
        url = f"{config.OVERTURE_TILES}/{self.release}/{theme}.pmtiles"

        # The reader asks for the index again for every tile.
        @lru_cache(maxsize=64)
        def part(offset, length):
            return self.client.get(url, headers={"Range": f"bytes={offset}-{offset + length - 1}"}).raise_for_status().content

        east, south, metres = sheet(lat, lon)
        scale, far = 2 ** zoom, reach / metres
        wanted = [(x, y) for x in range(int((east - far) * scale), int((east + far) * scale) + 1)
                  for y in range(int((south - far) * scale), int((south + far) * scale) + 1)]
        reader = Reader(part)
        reader.get(zoom, *wanted[0])
        with ThreadPoolExecutor(6) as pool:
            for at, data in zip(wanted, pool.map(lambda at: reader.get(zoom, *at), wanted)):
                if data:
                    yield *at, gzip.decompress(data) if data[:2] == b"\x1f\x8b" else data


def sheet(lat, lon):
    """Where a spot is on the flat map, from 0 to 1, and how many metres wide the map is there."""
    return (lon + 180) / 360, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2, EARTH * math.cos(math.radians(lat))


def open_atlas(work):
    try:
        with httpx.Client(timeout=20, headers={"User-Agent": config.USER_AGENT}) as client:
            return work(Atlas(client))
    except Exception as error:
        raise OvertureError("Overture Maps did not answer.") from error


# The town

# In the order the browser knows them by. See frontend/src/lib/world/town.ts.
ROADS = ("trunk", "primary", "secondary", "tertiary", "residential", "service", "track", "path", "rail")
ROAD_KIND = {"motorway": "trunk", "unclassified": "residential", "unknown": "residential", "living_street": "residential",
             "footway": "path", "pedestrian": "path", "steps": "path", "cycleway": "path", "bridleway": "path", "standard_gauge": "rail"}
LANDS = ("grass", "field", "bare", "wood", "campus", "pitch", "water")
COVER = {"grass": "grass", "shrub": "grass", "crop": "field", "barren": "bare", "forest": "wood"}
USE = {"park": "grass", "garden": "grass", "playground": "pitch", "pitch": "pitch", "college": "campus", "university": "campus", "school": "campus", "wood": "wood", "forest": "wood"}


def height_of(about, size, chance):
    """Metres. `chance` is from 0 to 1 and always the same for one building."""
    if about.get("height"):
        return float(about["height"])
    if about.get("num_floors"):
        return about["num_floors"] * FLOOR + 0.6
    if size < 30:
        return 2.8
    if size > 900:
        return 7 + chance * 4  # halls, sheds and schools
    floors = 1 + chance * (1.3 if size < 80 else 2.3 if size < 220 else 3.4)
    return round(floors) * FLOOR + 0.6


def straighten(points, closed):
    """Without repeated points and points on a straight line, which only cost time to draw."""
    clean = [p for i, p in enumerate(points) if (i == 0 and not closed) or p != points[i - 1]]
    kept = []
    for i, (x, y) in enumerate(clean):
        if not closed and i in (0, len(clean) - 1):
            kept.append((x, y))
            continue
        ax, ay = clean[i - 1]
        bx, by = clean[(i + 1) % len(clean)]
        if abs((x - ax) * (by - y) - (y - ay) * (bx - x)) > 1:
            kept.append((x, y))
    return kept


def inside_tile(line):
    """Tiles overlap a little. Cuts a line at the edges of its own tile, so no street is drawn twice."""
    piece = []
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        start, end = 0.0, 1.0
        for a, d in ((ax, bx - ax), (ay, by - ay)):
            if d:
                near, far = sorted(((0 - a) / d, (1 - a) / d))
                start, end = max(start, near), min(end, far)
            elif not 0 <= a <= 1:
                end = -1.0
        if start >= end:
            if piece:
                yield piece
            piece = []
            continue
        first, last = [(ax + (bx - ax) * t, ay + (by - ay) * t) for t in (start, end)]
        if piece and start > 0:
            yield piece
            piece = []
        piece = [*piece, last] if piece else [first, last]
        if end < 1:
            yield piece
            piece = []
    if piece:
        yield piece


def steps(points):
    """Each corner as a step from the one before, which makes for small numbers."""
    row, x, y = [], 0, 0
    for px, py in points:
        row += [px - x, py - y]
        x, y = px, py
    return row


def town_around(lat, lon):
    return open_atlas(lambda atlas: read_town(atlas, lat, lon))


def read_town(atlas, lat, lon):
    east, south, metres = sheet(lat, lon)

    def place(theme, zoom, wanted, keep):
        scale = 2 ** zoom
        for tx, ty, data in atlas.tiles(theme, zoom, lat, lon, REACH):
            def ground(points, tx=tx, ty=ty):
                return [(round(((tx + x) / scale - east) * metres / UNIT), round(((ty + y) / scale - south) * metres / UNIT)) for x, y in points]
            for name, about, shapes in features(data, wanted, keep):
                yield name, about, shapes, ground

    near = lambda points: any(math.hypot(x, y) * UNIT < REACH for x, y in points)

    # A building on the edge of a tile is cut in both. The bigger piece is the whole one.
    best = {}
    for _, about, shapes, ground in place("buildings", 14, ("building",), ("id", "height", "num_floors", "is_underground")):
        if about.get("is_underground"):
            continue
        for ring in shapes:
            # Outer rings run one way, holes the other.
            if len(ring) < 3 or area(ring) <= 0:
                continue
            points = ground(ring)
            size = abs(area(points)) * UNIT * UNIT
            key = about.get("id") or str(points[0])
            if size >= SMALLEST and near(points[:1]) and (key not in best or size > best[key][0]):
                best[key] = (size, points, about)
    buildings = []
    for key, (size, points, about) in best.items():
        points = straighten(points, True)
        if len(points) > 2:
            chance = (zlib.crc32(key.encode()) % 1000) / 1000
            buildings.append([round(height_of(about, size, chance) * 10), *steps(points)])

    roads, names = [], {}
    for _, about, shapes, ground in place("transportation", 14, ("segment",), ("class", "subtype", "@name")):
        kind = (about.get("class") or "").removesuffix("_link")
        kind = ROAD_KIND.get(kind, kind)
        if kind not in ROADS:
            continue
        name = names.setdefault(about["@name"], len(names)) if about.get("@name") else -1
        for shape in shapes:
            for piece in inside_tile(shape):
                points = straighten(ground(piece), False)
                if len(points) > 1 and near(points):
                    roads.append([ROADS.index(kind), name, *steps(points)])

    lands, trees, lamps, streams = [], [], [], []
    for layer, about, shapes, ground in place("base", 13, ("land_cover", "land_use", "land", "water", "infrastructure"), ("class", "subtype")):
        kind, group = about.get("class"), about.get("subtype")
        if layer == "infrastructure" or kind == "tree":
            spots = trees if kind == "tree" else lamps if kind == "street_lamp" else None
            if spots is not None:
                spots += [p for shape in shapes for p in ground(p for p in shape if 0 <= p[0] < 1 and 0 <= p[1] < 1) if near([p])]
            continue
        if layer == "water" and kind in ("canal", "stream", "river", "drain", "ditch") and all(len(s) < 3 or area(s) == 0 or s[0] != s[-1] for s in shapes) and group != "lake":
            streams += [steps(points) for shape in shapes for piece in inside_tile(shape) if len(points := straighten(ground(piece), False)) > 1 and near(points)]
            continue
        land = "water" if layer == "water" else COVER.get(group) if layer == "land_cover" else USE.get(kind) or USE.get(group)
        if not land:
            continue
        for ring in shapes:
            points = straighten(ground(ring), True)
            size = abs(area(points)) * UNIT * UNIT
            if len(points) > 2 and area(ring) > 0 and size > 60 and near(points):
                lands.append((layer != "land_cover", land == "water", -size, [LANDS.index(land), *steps(points)]))
    # Painted in this order: the wide and vague first, the small and exact last.
    lands.sort(key=lambda row: row[:3])

    flat = lambda spots: [n for spot in dict.fromkeys(spots) for n in spot]
    return {"lat": lat, "lon": lon, "unit": UNIT, "reach": REACH, "release": atlas.release, "buildings": buildings,
            "roads": roads, "names": list(names), "lands": [row[3] for row in lands], "streams": streams, "trees": flat(trees), "lamps": flat(lamps)}


# Named shops, written the way OpenStreetMap writes them so both go through the same rules.

TEACHING = {"college_university": "college", "school": "school", "private_school": "school", "high_school": "school",
            "elementary_school": "school", "middle_school": "school", "preschool": "school", "day_care_preschool": "school"}
# What a shop calls itself says more than the group a website put it in.
BY_NAME = [
    (r"\btif+ins?\b", {"amenity": "fast_food"}),
    (r"\bhostels?\b", {"tourism": "hostel"}),
    (r"\bjuices?\b", {"amenity": "juice_bar"}),
    (r"\bbaker(y|ies|s)\b", {"shop": "bakery"}),
    (r"\bmedicals?\b|\bpharmacy\b|\bmedical (and|&) general\b", {"amenity": "pharmacy"}),
    (r"\bstationer(y|ies|s)\b|\bxerox\b|\bbook (stall|depot|centre|center)\b", {"shop": "stationery"}),
    (r"\bkirana\b|\bgeneral stores?\b|\bprovision", {"shop": "convenience"}),
    (r"\bsuper ?mark(et|t)\b|\bsuper ?bazaa?r\b", {"shop": "supermarket"}),
    (r"\bmobiles?\b", {"shop": "mobile_phone"}),
]
BY_GROUP = {
    "cafe": {"amenity": "cafe"}, "coffee_shop": {"amenity": "cafe"}, "tea_room": {"amenity": "cafe"},
    "fast_food_restaurant": {"amenity": "fast_food"}, "smoothie_juice_bar": {"amenity": "juice_bar"}, "bakery": {"shop": "bakery"},
    "dessert_shop": {"shop": "confectionery"}, "ice_cream_shop": {"shop": "ice_cream"}, "bar": {"shop": "bar"}, "pub": {"shop": "bar"},
    "grocery_store": {"shop": "convenience"}, "indian_grocery_store": {"shop": "convenience"}, "convenience_store": {"shop": "convenience"}, "supermarket": {"shop": "supermarket"},
    "pharmacy": {"amenity": "pharmacy"}, "gym": {"leisure": "fitness_centre"}, "hospital": {"amenity": "hospital"},
    "doctors_office": {"amenity": "clinic"}, "health_care": {"amenity": "clinic"}, "medical_center": {"amenity": "clinic"},
    "stationery_store": {"shop": "stationery"}, "educational_supply_store": {"shop": "stationery"}, "office_supply_store": {"shop": "stationery"}, "bookstore": {"shop": "books"},
    "hostel": {"tourism": "hostel"}, "software_development": {"office": "it"}, "internet_marketing_service": {"office": "it"}, "corporate_or_business_office": {"office": "company"},
    "government_office": {"office": "government"}, "post_office": {"office": "government"}, "b2b_business_management_service": {"office": "financial"},
    "bank": {"amenity": "bank"}, "bank_or_credit_union": {"amenity": "bank"}, "credit_union": {"amenity": "bank"}, "atm": {"amenity": "atm"}, "gas_station": {"amenity": "fuel"},
    "bus_station": {"highway": "bus_stop"}, "train_station": {"railway": "station"}, "shopping": {"shop": "yes"}, "shopping_mall": {"shop": "mall"},
}
# Shown as other shops, under the name of the group.
ALSO_SHOPS = re.compile(r"store|dealer|repair|salon|barber|jewel|hardware|laundry|cleaning|tailor|sewing|dent|laborator|diagnostic|travel|real_estate|supplier|florist|flowers|movie_theater|arcade|tire|parts|photograph|caterer|hotel")
PLACEHOLDER = 5  # this many places on one exact spot means nobody knew where they are


def tags_of(name, group):
    """OpenStreetMap tags for an Overture place, or None if it is of no use here."""
    if group in TEACHING:
        return {"amenity": TEACHING[group]}
    if group == "education":
        return {"amenity": "college" if re.search(r"college|institute|university", name, re.I) else "school"}
    for pattern, tags in BY_NAME:
        if re.search(pattern, name, re.I):
            return tags
    if group in BY_GROUP:
        return BY_GROUP[group]
    if group.endswith("restaurant"):
        return {"amenity": "restaurant"}
    return {"shop": group} if ALSO_SHOPS.search(group) else None


def plain(name):
    return re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()


def alike(a, b):
    """Whether two plain names mean the same shop. Comparing letters is slow, so cheap checks go first."""
    if not a or not b:
        return False
    if a in b or b in a:
        return True
    pair = SequenceMatcher(None, a, b)
    return pair.real_quick_ratio() > 0.8 and pair.quick_ratio() > 0.8 and pair.ratio() > 0.8


def apart(a, b):
    """Metres between two places that are close together."""
    return math.hypot((a["lat"] - b["lat"]) * 110_574, (a["lon"] - b["lon"]) * 111_320 * math.cos(math.radians(a["lat"])))


class Nearby:
    """Finds what lies within `reach` metres without looking at everything else."""

    def __init__(self, lat, reach):
        self.reach, self.cells = reach, defaultdict(list)
        # A little wider than the reach, as the ground scale changes slightly across a town.
        self.tall, self.wide = 110_574 / (reach * 1.02), 111_320 * math.cos(math.radians(lat)) / (reach * 1.02)

    def cell(self, at):
        return math.floor(at["lat"] * self.tall), math.floor(at["lon"] * self.wide)

    def add(self, at, what=None):
        self.cells[self.cell(at)].append((at, what))

    def around(self, at):
        y, x = self.cell(at)
        for key in product((y - 1, y, y + 1), (x - 1, x, x + 1)):
            for other, what in self.cells.get(key, ()):
                if apart(at, other) < self.reach:
                    yield what


def shops_around(lat, lon, radius):
    return open_atlas(lambda atlas: read_shops(atlas, lat, lon, radius))


def read_shops(atlas, lat, lon, radius):
    found = []
    scale = 2 ** 14
    here = {"lat": lat, "lon": lon}
    for tx, ty, data in atlas.tiles("places", 14, lat, lon, radius):
        for _, about, shapes in features(data, ("place",), ("id", "@name", "taxonomy", "basic_category", "confidence", "operating_status")):
            x, y = shapes[0][0]
            if not (0 <= x < 1 and 0 <= y < 1) or not about.get("@name"):
                continue
            at = {"lat": math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (ty + y) / scale)))), "lon": (tx + x) / scale * 360 - 180}
            if apart(here, at) <= radius:
                found.append({**about, **at})

    heaps = Nearby(lat, 3)
    for p in found:
        heaps.add(p)
    shops = []
    for p in found:
        if sum(1 for _ in heaps.around(p)) >= PLACEHOLDER:
            continue
        confidence = p.get("confidence") or 0
        if confidence < config.OVERTURE_MIN_CONFIDENCE or "closed" in (p.get("operating_status") or ""):
            continue
        group = json.loads(p.get("taxonomy") or "{}").get("primary") or p.get("basic_category") or ""
        tags = tags_of(p["@name"], group)
        if tags:
            shops.append({"type": "overture", "id": p["id"], "lat": round(p["lat"], 6), "lon": round(p["lon"], 6),
                          "tags": {**tags, "name": p["@name"].strip()}, "confidence": round(confidence, 2)})
    return shops


def add_new(mapped, shops):
    """The mapped places with the shops that are not among them yet. OpenStreetMap wins, then the surest."""
    known = Nearby(shops[0]["lat"] if shops else 0, 400)
    for e in mapped:
        at, name = e if "lat" in e else e.get("center") or {}, plain((e.get("tags") or {}).get("name") or "")
        if "lat" in at and name:
            known.add(at, name)
    new = []
    for shop in sorted(shops, key=lambda s: -s["confidence"]):
        name = plain(shop["tags"]["name"])
        if any(alike(name, other) for other in known.around(shop)):
            continue
        known.add(shop, name)
        new.append(shop)
    return mapped + new
