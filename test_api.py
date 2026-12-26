import json, os, re, subprocess, sys
from datetime import datetime, timezone

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import config, main

client = TestClient(main.app)
URL = "/area-analysis?area=ghatkesar&business_type=cafe"
ELEMENTS = [
    {"type": "node", "id": 1, "lat": 17.452, "lon": 78.6843, "tags": {"amenity": "cafe", "name": "Mock A"}},
    {"type": "way", "id": 2, "center": {"lat": 17.455, "lon": 78.6843}, "tags": {"amenity": "cafe"}},
    {"type": "way", "id": 2, "center": {"lat": 17.455, "lon": 78.6843}, "tags": {"amenity": "cafe"}},
    {"type": "node", "id": 3, "tags": {"amenity": "cafe"}},
    {"type": "node", "id": 4, "lat": 17.451, "lon": 78.686, "tags": {"amenity": "college"}},
]


@pytest.fixture(autouse=True)
def temp_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "CACHE_DIR", tmp_path)
    monkeypatch.setattr(main, "BUNDLED", tmp_path)
    monkeypatch.setattr(main.overture, "shops_around", lambda lat, lon, radius: [])


def mock(monkeypatch, status=200, body=None, error=None):
    async def post(self, url, **kwargs):
        assert url == config.OVERPASS_URL
        if error:
            raise error
        return httpx.Response(status, json=body if body is not None else {"elements": ELEMENTS})
    monkeypatch.setattr(httpx.AsyncClient, "post", post)


def test_areas():
    assert set(client.get("/areas").json()) == {"ghatkesar", "narapally"}


def test_parses_dedupes_sorts_and_counts(monkeypatch):
    mock(monkeypatch)
    r = client.get(URL).json()
    assert r["source"] == "live" and r["competitor_count"] == 2 == len(r["competitors"])
    assert [p["id"] for p in r["competitors"]] == [1, 2]
    assert len(r["demand_indicators"]["colleges"]) == 1


@pytest.mark.parametrize("kwargs", [
    {"status": 429, "body": {}}, {"status": 504, "body": {}},
    {"body": {"elements": [], "remark": "runtime error: Query timed out"}},
    {"error": httpx.ConnectTimeout("slow")},
])
def test_failure_is_never_zero(monkeypatch, kwargs):
    mock(monkeypatch, **kwargs)
    r = client.get(URL).json()
    assert r["source"] == "unavailable" and r["competitor_count"] is None and r["error"]


def test_cached_result_used_when_overpass_fails(monkeypatch):
    mock(monkeypatch)
    client.get(URL)
    mock(monkeypatch, status=429, body={})
    r = client.get(URL + "&refresh=true").json()
    assert r["source"] == "cached" and r["competitor_count"] == 2 and r["warning"]


def test_real_empty_result_is_zero(monkeypatch):
    mock(monkeypatch, body={"elements": []})
    assert client.get(URL).json()["competitor_count"] == 0


def test_validation():
    assert client.get("/area-analysis?area=mars&business_type=cafe").status_code == 404
    assert client.get("/area-analysis?area=ghatkesar&business_type=x").status_code == 422
    assert client.get(URL + "&radius_m=999999").status_code == 422
    assert client.get(URL + "&lat=17.4").status_code == 422


def test_one_search_serves_every_business_type(monkeypatch):
    searches = []

    async def post(self, url, **kwargs):
        searches.append(kwargs["data"]["data"])
        return httpx.Response(200, json={"elements": ELEMENTS + [{"type": "node", "id": 9, "lat": 17.452, "lon": 78.685, "tags": {"shop": "bakery"}}]})
    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    counts = {b: client.get(f"/area-analysis?area=ghatkesar&business_type={b}").json()["competitor_count"] for b in config.BUSINESS}
    assert len(searches) == 1
    assert counts["cafe"] == 2 and counts["bakery"] == 1 and counts["gym"] == 0


def test_query_asks_for_every_rule():
    query = main.build_query(17.4, 78.6, 1000)
    rules = [r for b in config.BUSINESS.values() for r in b["rules"]] + [r for g in config.DEMAND.values() for r in g] + config.SHOPS
    for key, pattern in rules:
        assert f'nwr["{key}"](' in query or f'nwr["{key}"~"{pattern}"](' in query


def test_radius_and_pin_are_cached_apart(monkeypatch):
    mock(monkeypatch)
    client.get(URL)
    assert client.get(URL + "&radius_m=500").json()["source"] == "live"
    assert client.get(URL + "&lat=17.46&lon=78.68").json()["source"] == "live"
    assert client.get(URL).json()["source"] == "cached"


def test_damaged_cache_is_searched_again(monkeypatch, tmp_path):
    mock(monkeypatch)
    client.get(URL)
    for file in tmp_path.glob("places_*.json"):
        file.write_text("{}")
    assert client.get(URL).json()["source"] == "live"


def test_website_lists_match_the_server():
    data = config.HERE.parent / "frontend" / "src" / "data"
    business = (data / "business.ts").read_text(encoding="utf-8")
    listed = re.findall(r'^  (\w+): \{\s*name: "([^"]+)"', business.split("satisfies")[0], re.M)
    assert dict(listed) == {k: b["name"] for k, b in config.BUSINESS.items()}
    assert all(b["note"] in business for b in config.BUSINESS.values() if b["note"])
    areas = re.findall(r'(\w+): \{ name: "([^"]+)", lat: ([\d.]+), lon: ([\d.]+)', (data / "areas.ts").read_text(encoding="utf-8"))
    assert {a: (n, float(y), float(x)) for a, n, y, x in areas} == {k: (a["name"], a["lat"], a["lon"]) for k, a in config.AREAS.items()}


@pytest.mark.parametrize("saved_as", ["__next.check/__PAGE__.txt", "__next.check.__PAGE__.txt"])
def test_early_page_files_are_found_however_the_build_named_them(tmp_path, saved_as):
    file = tmp_path / "check" / saved_as
    file.parent.mkdir(parents=True)
    file.write_text("the page")
    app = FastAPI()
    app.mount("/", main.Site(directory=tmp_path, html=True))
    site = TestClient(app)
    assert site.get("/check/__next.check.__PAGE__.txt").text == "the page"
    assert site.get("/check/__next.other.__PAGE__.txt").status_code == 404


def test_both_maps_are_joined_without_doubles(monkeypatch):
    mock(monkeypatch)
    def shop(number, name, lat, confidence):
        return {"type": "overture", "id": number, "lat": lat, "lon": 78.6843, "tags": {"amenity": "cafe", "name": name}, "confidence": confidence}
    monkeypatch.setattr(main.overture, "shops_around", lambda lat, lon, radius: [shop("x", "Mock A", 17.4521, 0.9), shop("y", "Blue Door", 17.453, 0.3)])
    found = client.get(URL).json()["competitors"]
    assert [(p["name"], p["sure"]) for p in found if p["name"]] == [("Mock A", True), ("Blue Door", False)]


def test_joining_two_big_maps_is_quick_and_keeps_far_namesakes():
    from time import perf_counter
    from backend.overture import add_new
    shop = lambda i, name, lat, lon, **more: {"type": "overture", "id": i, "lat": lat, "lon": lon, "tags": {"shop": "yes", "name": name}, "confidence": 0.9, **more}
    mapped = [{**shop(i, f"Shop number {i} on the hill", 17 + i % 50 * 0.001, 78 + i // 50 * 0.001), "type": "node"} for i in range(1000)]
    started = perf_counter()
    joined = add_new(mapped, [
        *(shop(f"o{i}", f"Store {i * 7919} by the lake", 17 + i % 50 * 0.001, 78 + i // 50 * 0.001) for i in range(1000)),
        shop("double", "Shop number 7 on the hill!", 17.0072, 78.0001), shop("namesake", "Shop number 7 on the hill", 17.0072, 78.03)])
    assert perf_counter() - started < 5
    ids = {e["id"] for e in joined}
    assert "namesake" in ids and "double" not in ids


def test_one_map_failing_is_said_and_searched_again(monkeypatch):
    def fail(lat, lon, radius):
        raise main.overture.OvertureError("down")
    mock(monkeypatch)
    monkeypatch.setattr(main.overture, "shops_around", fail)
    assert client.get(URL).json()["warning"]
    monkeypatch.setattr(main.overture, "shops_around", lambda lat, lon, radius: [])
    assert client.get(URL).json()["source"] == "live"


def test_a_town_is_fetched_once_and_shared_by_nearby_spots(monkeypatch):
    asked = []
    monkeypatch.setattr(main.overture, "town_around", lambda lat, lon: asked.append((lat, lon)) or {"lat": lat, "lon": lon, "buildings": []})
    first = client.get("/town", params={"lat": 17.4511, "lon": 78.6843}).json()
    again = client.get("/town", params={"lat": 17.4502, "lon": 78.6838}).json()
    assert first == again and asked == [(17.45, 78.68)]


def test_a_missing_town_is_an_error_not_an_empty_one(monkeypatch, tmp_path):
    def fail(lat, lon):
        raise main.overture.OvertureError("down")
    monkeypatch.setattr(main.overture, "town_around", fail)
    assert client.get("/town", params={"lat": 17.45, "lon": 78.68}).status_code == 503
    assert not list(tmp_path.iterdir())


def test_a_read_only_host_starts_from_the_searches_in_the_project(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "BUNDLED", tmp_path / "project")
    monkeypatch.setattr(main, "CACHE_DIR", tmp_path / "temporary" / "cache")
    (tmp_path / "project").mkdir()
    monkeypatch.setattr(main.overture, "town_around", lambda lat, lon: {"built": [lat, lon]})
    (tmp_path / "project" / "town_17.45_78.68.json").write_text('{"built": "before"}')
    old = datetime(2020, 1, 1, tzinfo=timezone.utc).isoformat()
    (tmp_path / "project" / "places_17.45003_78.68244_2000.json").write_text(json.dumps({"retrieved_at": old, "complete": True, "elements": ELEMENTS}))

    assert client.get("/town", params={"lat": 17.45, "lon": 78.68}).json() == {"built": "before"}
    assert client.get("/town", params={"lat": 17.5, "lon": 78.6}).json() == {"built": [17.5, 78.6]}
    mock(monkeypatch, status=429, body={})
    assert client.get(URL).json()["source"] == "cached"
    mock(monkeypatch)
    assert client.get(URL).json()["source"] == "live"
    # What was found since then lies in the temporary folder and wins over the older copy.
    assert client.get(URL).json()["retrieved_at"] > old
    assert len(list((tmp_path / "project").iterdir())) == 2
    assert {p.name for p in main.CACHE_DIR.iterdir()} == {"town_17.50_78.60.json", "places_17.45003_78.68244_2000.json"}


def test_a_host_is_recognised():
    ask = "import config, main, store; print(config.HOSTED, main.CACHE_DIR == main.BUNDLED, store.lasting())"

    def start(**settings):
        plain = {k: v for k, v in os.environ.items() if k not in ("VERCEL", "DATABASE_URL")}
        return subprocess.run([sys.executable, "-c", ask], cwd=config.HERE, env={**plain, **settings}, capture_output=True, text=True, check=True).stdout.split()

    assert start() == ["False", "True", "True"]
    assert start(VERCEL="1") == ["True", "False", "False"]
    assert start(VERCEL="1", DATABASE_URL="postgres://somewhere") == ["True", "False", "True"]


def test_shapes_are_read_from_a_vector_tile():
    def field(number, body):
        return bytes([number << 3 | 2, len(body)]) + body
    # A square of 10 by 10 units at 5, 5, in a layer that also names its floors.
    square = bytes([9, 10, 10, 26, 20, 0, 0, 20, 19, 0, 15])
    feature = field(2, bytes([0, 0, 1, 1])) + bytes([3 << 3, 3]) + field(4, square)
    values = field(4, field(1, b"b1")) + field(4, bytes([5 << 3, 2]))
    layer = field(1, b"building") + field(2, feature) + field(3, b"id") + field(3, b"num_floors") + values + bytes([5 << 3, 100])
    [(name, about, [ring])] = main.overture.features(field(3, layer), ("building",), ("id", "num_floors"))
    assert name == "building" and about == {"id": "b1", "num_floors": 2}
    assert ring == [(0.05, 0.05), (0.15, 0.05), (0.15, 0.15), (0.05, 0.15)]
    assert main.overture.height_of(about, 100, 0.5) == 2 * main.overture.FLOOR + 0.6
