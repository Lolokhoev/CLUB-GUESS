#!/usr/bin/env python3
"""Download OpenStreetMap roads and building footprints for Novy Redant.
Run from the project root: python tools/fetch_osm_map.py
Output: data/novy_redant_osm.json (local metric coordinates, origin at village centre).
"""
import json
import math
import os
import time
import urllib.parse
import urllib.request

# OpenStreetMap village centre (OSM node 1880975374).
LAT0 = 43.47201
LON0 = 44.80733
# Approx. 1.8 km north-south by 1.7 km east-west village envelope.
SOUTH, WEST, NORTH, EAST = 43.4637, 44.7968, 43.4803, 44.8184

QUERY = f"""[out:json][timeout:90];
(
  way["highway"]({SOUTH},{WEST},{NORTH},{EAST});
  way["building"]({SOUTH},{WEST},{NORTH},{EAST});
);
out body geom;
"""
ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

def local_xy(lat, lon):
    x = (lon - LON0) * 111320.0 * math.cos(math.radians(LAT0))
    z = -(lat - LAT0) * 111320.0
    return [round(x, 2), round(z, 2)]

def main():
    payload = urllib.parse.urlencode({"data": QUERY}).encode()
    data = None
    for endpoint in ENDPOINTS:
        try:
            req = urllib.request.Request(
                endpoint, data=payload,
                headers={"User-Agent": "IngushetiaPathOfMountains/0.1 (OSM map importer)"}
            )
            with urllib.request.urlopen(req, timeout=110) as response:
                data = json.loads(response.read().decode("utf-8"))
            break
        except Exception as exc:
            print(f"Overpass endpoint failed: {endpoint}: {exc}")
            time.sleep(2)
    if data is None:
        raise SystemExit("Could not download OSM data. Try again later or use another Overpass mirror.")

    roads, buildings = [], []
    for element in data.get("elements", []):
        tags = element.get("tags", {})
        points = [local_xy(p["lat"], p["lon"]) for p in element.get("geometry", [])]
        if len(points) < 2:
            continue
        if "highway" in tags:
            roads.append({
                "id": element["id"],
                "type": tags.get("highway", "road"),
                "name": tags.get("name", ""),
                "points": points
            })
        if "building" in tags and len(points) >= 4:
            buildings.append({
                "id": element["id"],
                "type": tags.get("building", "yes"),
                "name": tags.get("name", ""),
                "points": points
            })

    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(project_root, "data")
    os.makedirs(data_dir, exist_ok=True)
    output = {
        "source": "© OpenStreetMap contributors",
        "licence": "Open Database License (ODbL) 1.0",
        "centre": {"lat": LAT0, "lon": LON0},
        "bounds": {"south": SOUTH, "west": WEST, "north": NORTH, "east": EAST},
        "roads": roads,
        "buildings": buildings
    }
    output_path = os.path.join(data_dir, "novy_redant_osm.json")
    with open(output_path, "w", encoding="utf-8") as file:
        json.dump(output, file, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {len(roads)} road ways and {len(buildings)} building footprints to {output_path}")
    print("Map data: © OpenStreetMap contributors, ODbL 1.0")

if __name__ == "__main__":
    main()
