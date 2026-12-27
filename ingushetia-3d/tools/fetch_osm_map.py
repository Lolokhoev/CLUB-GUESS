#!/usr/bin/env python3
"""Download and clip real OSM roads/building footprints for Novy Redant.

All coordinates are converted to local metres around the village centre.
Roads are clipped to the selected village area because Overpass returns the
full geometry of ways that only partly intersect the requested bounding box.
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

# Initial play area: approximately 1.8 km east-west by 1.85 km north-south.
SOUTH, WEST, NORTH, EAST = 43.4637, 44.7968, 43.4803, 44.8184

QUERY = f"""[out:json][timeout:120];
(
  way["highway"]({SOUTH},{WEST},{NORTH},{EAST});
  way["building"]({SOUTH},{WEST},{NORTH},{EAST});
  way["building:part"]({SOUTH},{WEST},{NORTH},{EAST});
  relation["building"]({SOUTH},{WEST},{NORTH},{EAST});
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


_corner_points = [
    local_xy(SOUTH, WEST),
    local_xy(SOUTH, EAST),
    local_xy(NORTH, WEST),
    local_xy(NORTH, EAST),
]
MIN_X = min(point[0] for point in _corner_points)
MAX_X = max(point[0] for point in _corner_points)
MIN_Z = min(point[1] for point in _corner_points)
MAX_Z = max(point[1] for point in _corner_points)


def clip_segment(a, b):
    """Liang-Barsky clipping of a local-metre segment to the map rectangle."""
    x0, z0 = a
    x1, z1 = b
    dx = x1 - x0
    dz = z1 - z0
    t0, t1 = 0.0, 1.0
    tests = [
        (-dx, x0 - MIN_X),
        (dx, MAX_X - x0),
        (-dz, z0 - MIN_Z),
        (dz, MAX_Z - z0),
    ]
    for p, q in tests:
        if abs(p) < 1e-12:
            if q < 0:
                return None
            continue
        r = q / p
        if p < 0:
            if r > t1:
                return None
            t0 = max(t0, r)
        else:
            if r < t0:
                return None
            t1 = min(t1, r)
    return (
        [round(x0 + t0 * dx, 2), round(z0 + t0 * dz, 2)],
        [round(x0 + t1 * dx, 2), round(z0 + t1 * dz, 2)],
    )


def clip_polyline(points):
    """Return all contiguous portions of a line that lie inside the map area."""
    runs = []
    current = []
    for index in range(len(points) - 1):
        clipped = clip_segment(points[index], points[index + 1])
        if clipped is None:
            if len(current) >= 2:
                runs.append(current)
            current = []
            continue

        start, end = clipped
        if not current:
            current = [start, end]
        elif math.dist(current[-1], start) <= 0.15:
            if math.dist(current[-1], end) > 0.15:
                current.append(end)
        else:
            if len(current) >= 2:
                runs.append(current)
            current = [start, end]

    if len(current) >= 2:
        runs.append(current)

    return [
        run for run in runs
        if sum(math.dist(run[i], run[i + 1]) for i in range(len(run) - 1)) >= 2.0
    ]


def _clip_ring_edge(points, inside, intersect):
    if not points:
        return []
    output = []
    previous = points[-1]
    previous_inside = inside(previous)
    for current in points:
        current_inside = inside(current)
        if current_inside:
            if not previous_inside:
                output.append(intersect(previous, current))
            output.append(current)
        elif previous_inside:
            output.append(intersect(previous, current))
        previous = current
        previous_inside = current_inside
    return output


def clip_polygon(points):
    """Sutherland-Hodgman clipping for an OSM building ring."""
    ring = points[:]
    if len(ring) > 1 and math.dist(ring[0], ring[-1]) < 0.15:
        ring.pop()

    ring = _clip_ring_edge(
        ring, lambda p: p[0] >= MIN_X,
        lambda a, b: [MIN_X, a[1] + (b[1] - a[1]) * (MIN_X - a[0]) / (b[0] - a[0])]
    )
    ring = _clip_ring_edge(
        ring, lambda p: p[0] <= MAX_X,
        lambda a, b: [MAX_X, a[1] + (b[1] - a[1]) * (MAX_X - a[0]) / (b[0] - a[0])]
    )
    ring = _clip_ring_edge(
        ring, lambda p: p[1] >= MIN_Z,
        lambda a, b: [a[0] + (b[0] - a[0]) * (MIN_Z - a[1]) / (b[1] - a[1]), MIN_Z]
    )
    ring = _clip_ring_edge(
        ring, lambda p: p[1] <= MAX_Z,
        lambda a, b: [a[0] + (b[0] - a[0]) * (MAX_Z - a[1]) / (b[1] - a[1]), MAX_Z]
    )

    cleaned = []
    for point in ring:
        point = [round(point[0], 2), round(point[1], 2)]
        if not cleaned or math.dist(cleaned[-1], point) > 0.15:
            cleaned.append(point)
    if len(cleaned) > 2 and math.dist(cleaned[0], cleaned[-1]) < 0.15:
        cleaned.pop()
    if len(cleaned) < 3:
        return []

    area = 0.5 * abs(sum(
        cleaned[i][0] * cleaned[(i + 1) % len(cleaned)][1]
        - cleaned[(i + 1) % len(cleaned)][0] * cleaned[i][1]
        for i in range(len(cleaned))
    ))
    return cleaned if area >= 4.0 else []


def download_osm():
    payload = urllib.parse.urlencode({"data": QUERY}).encode()
    for endpoint in ENDPOINTS:
        try:
            request = urllib.request.Request(
                endpoint,
                data=payload,
                headers={"User-Agent": "IngushetiaPathOfMountains/0.2 (OSM map importer)"},
            )
            with urllib.request.urlopen(request, timeout=140) as response:
                return json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            print(f"Overpass endpoint failed: {endpoint}: {exc}")
            time.sleep(2)
    raise SystemExit("Could not download OSM data from the available Overpass endpoints.")


def main():
    data = download_osm()
    elements = data.get("elements", [])

    # Multipolygon relation outer rings may contain building outlines that are
    # not individually tagged as buildings. Avoid adding those member ways twice.
    relation_outer_ids = set()
    for element in elements:
        if element.get("type") != "relation" or "building" not in element.get("tags", {}):
            continue
        for member in element.get("members", []):
            if member.get("type") == "way" and member.get("role") == "outer":
                relation_outer_ids.add(member.get("ref"))

    roads = []
    buildings = []

    for element in elements:
        element_type = element.get("type")
        tags = element.get("tags", {})
        element_id = element.get("id")

        if element_type == "way":
            geometry = element.get("geometry", [])
            raw_points = [local_xy(point["lat"], point["lon"]) for point in geometry]
            if len(raw_points) < 2:
                continue

            if "highway" in tags:
                for segment_index, run in enumerate(clip_polyline(raw_points)):
                    roads.append({
                        "id": element_id,
                        "segment": segment_index,
                        "type": tags.get("highway", "road"),
                        "name": tags.get("name", ""),
                        "surface": tags.get("surface", ""),
                        "width": tags.get("width", ""),
                        "tags": tags,
                        "points": run,
                    })

            if ("building" in tags or "building:part" in tags) and element_id not in relation_outer_ids:
                clipped = clip_polygon(raw_points)
                if clipped:
                    buildings.append({
                        "id": element_id,
                        "type": tags.get("building", tags.get("building:part", "yes")),
                        "name": tags.get("name", ""),
                        "tags": tags,
                        "points": clipped,
                    })

        elif element_type == "relation" and "building" in tags:
            for member_index, member in enumerate(element.get("members", [])):
                if member.get("type") != "way" or member.get("role") != "outer":
                    continue
                geometry = member.get("geometry", [])
                raw_points = [local_xy(point["lat"], point["lon"]) for point in geometry]
                if len(raw_points) < 3:
                    continue
                clipped = clip_polygon(raw_points)
                if clipped:
                    buildings.append({
                        "id": element_id,
                        "member": member_index,
                        "type": tags.get("building", "yes"),
                        "name": tags.get("name", ""),
                        "tags": tags,
                        "points": clipped,
                    })

    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(project_root, "data")
    os.makedirs(data_dir, exist_ok=True)

    output = {
        "source": "© OpenStreetMap contributors",
        "licence": "Open Database License (ODbL) 1.0",
        "centre": {"lat": LAT0, "lon": LON0},
        "bounds_geo": {"south": SOUTH, "west": WEST, "north": NORTH, "east": EAST},
        "local_bounds": {
            "min_x": round(MIN_X, 2),
            "max_x": round(MAX_X, 2),
            "min_z": round(MIN_Z, 2),
            "max_z": round(MAX_Z, 2),
        },
        "roads": roads,
        "buildings": buildings,
        "stats": {
            "road_segments": len(roads),
            "building_footprints": len(buildings),
        },
    }

    output_path = os.path.join(data_dir, "novy_redant_osm.json")
    with open(output_path, "w", encoding="utf-8") as file:
        json.dump(output, file, ensure_ascii=False, separators=(",", ":"))

    print(f"Saved {len(roads)} clipped road sections and {len(buildings)} building footprints.")
    print(f"Local map bounds: X {MIN_X:.1f}..{MAX_X:.1f} m, Z {MIN_Z:.1f}..{MAX_Z:.1f} m")
    print("Source: © OpenStreetMap contributors, ODbL 1.0")


if __name__ == "__main__":
    main()
