#!/usr/bin/env python3
"""Import the mapped real-world features of Novy Redant from OpenStreetMap."""
import json
import math
import os
import time
import urllib.parse
import urllib.request

LAT0 = 43.47201
LON0 = 44.80733
SOUTH, WEST, NORTH, EAST = 43.4637, 44.7968, 43.4803, 44.8184

QUERY = f"""[out:json][timeout:120];
(
  way["highway"]({SOUTH},{WEST},{NORTH},{EAST});
  way["building"]({SOUTH},{WEST},{NORTH},{EAST});
  way["building:part"]({SOUTH},{WEST},{NORTH},{EAST});
  relation["building"]({SOUTH},{WEST},{NORTH},{EAST});
  way["barrier"]({SOUTH},{WEST},{NORTH},{EAST});
  way["waterway"]({SOUTH},{WEST},{NORTH},{EAST});
  way["natural"="tree_row"]({SOUTH},{WEST},{NORTH},{EAST});
  node["highway"="street_lamp"]({SOUTH},{WEST},{NORTH},{EAST});
  node["natural"="tree"]({SOUTH},{WEST},{NORTH},{EAST});
  node["power"~"pole|tower"]({SOUTH},{WEST},{NORTH},{EAST});
  node["man_made"="utility_pole"]({SOUTH},{WEST},{NORTH},{EAST});
  node["amenity"~"place_of_worship|community_centre|fuel|school|post_office|police|clinic|marketplace"]({SOUTH},{WEST},{NORTH},{EAST});
  node["shop"]({SOUTH},{WEST},{NORTH},{EAST});
  node["tourism"]({SOUTH},{WEST},{NORTH},{EAST});
  node["historic"]({SOUTH},{WEST},{NORTH},{EAST});
  node["highway"="bus_stop"]({SOUTH},{WEST},{NORTH},{EAST});
  way["amenity"~"place_of_worship|community_centre|fuel|school|post_office|police|clinic|marketplace"]({SOUTH},{WEST},{NORTH},{EAST});
  way["shop"]({SOUTH},{WEST},{NORTH},{EAST});
  way["tourism"]({SOUTH},{WEST},{NORTH},{EAST});
  way["historic"]({SOUTH},{WEST},{NORTH},{EAST});
);
out body geom;
"""
LANDCOVER_QUERY = f"""[out:json][timeout:90];
(
  way["landuse"~"residential|farmland|farmyard|allotments|garages|forest|orchard|meadow|grass|cemetery|industrial|commercial|village_green|recreation_ground"]({SOUTH},{WEST},{NORTH},{EAST});
  way["natural"~"wood|scrub|grassland|water|wetland"]({SOUTH},{WEST},{NORTH},{EAST});
  way["leisure"~"garden|park|playground|pitch"]({SOUTH},{WEST},{NORTH},{EAST});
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


_corners = [local_xy(SOUTH, WEST), local_xy(SOUTH, EAST),
            local_xy(NORTH, WEST), local_xy(NORTH, EAST)]
MIN_X = min(point[0] for point in _corners)
MAX_X = max(point[0] for point in _corners)
MIN_Z = min(point[1] for point in _corners)
MAX_Z = max(point[1] for point in _corners)


def clip_segment(a, b):
    x0, z0 = a
    x1, z1 = b
    dx, dz = x1 - x0, z1 - z0
    t0, t1 = 0.0, 1.0
    for p, q in [(-dx, x0 - MIN_X), (dx, MAX_X - x0),
                 (-dz, z0 - MIN_Z), (dz, MAX_Z - z0)]:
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
    return ([round(x0 + t0 * dx, 2), round(z0 + t0 * dz, 2)],
            [round(x0 + t1 * dx, 2), round(z0 + t1 * dz, 2)])


def clip_polyline(points):
    runs, current = [], []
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
    return [run for run in runs
            if sum(math.dist(run[i], run[i + 1])
                   for i in range(len(run) - 1)) >= 2.0]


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
        previous, previous_inside = current, current_inside
    return output


def clip_polygon(points):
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


def download_osm(query=QUERY, optional=False):
    payload = urllib.parse.urlencode({"data": query}).encode()
    for endpoint in ENDPOINTS:
        try:
            request = urllib.request.Request(
                endpoint, data=payload,
                headers={"User-Agent": "IngushetiaPathOfMountains/0.3 (OSM map importer)"}
            )
            with urllib.request.urlopen(request, timeout=120) as response:
                return json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            print(f"Overpass endpoint failed: {endpoint}: {exc}")
            time.sleep(2)
    if optional:
        print("Optional land-cover query unavailable; continuing without land-cover polygons.")
        return {"elements": []}
    raise SystemExit("Could not download the core road/building data from Overpass.")


def main():
    data = download_osm(QUERY)
    landcover_data = download_osm(LANDCOVER_QUERY, optional=True)
    elements = data.get("elements", [])
    relation_outer_ids = set()
    for element in elements:
        if element.get("type") == "relation" and "building" in element.get("tags", {}):
            for member in element.get("members", []):
                if member.get("type") == "way" and member.get("role") == "outer":
                    relation_outer_ids.add(member.get("ref"))

    roads, buildings, barriers, waterways, tree_rows, landcover = [], [], [], [], [], []
    street_lights, trees, utility_poles, pois = [], [], [], []

    for element in elements:
        element_type = element.get("type")
        tags = element.get("tags", {})
        element_id = element.get("id")

        if element_type == "node":
            point = local_xy(element["lat"], element["lon"])
            item = {"id": element_id, "tags": tags, "point": point}
            if tags.get("highway") == "street_lamp":
                street_lights.append(item)
            elif tags.get("natural") == "tree":
                trees.append(item)
            elif tags.get("power") in ("pole", "tower") or tags.get("man_made") == "utility_pole":
                utility_poles.append(item)
            if (tags.get("amenity") or tags.get("shop") or tags.get("tourism")
                    or tags.get("historic") or tags.get("highway") == "bus_stop"):
                pois.append({
                    "id": element_id, "element_type": "node",
                    "name": tags.get("name", ""),
                    "type": tags.get("amenity", tags.get("shop", tags.get("tourism", tags.get("historic", tags.get("highway", "poi"))))),
                    "tags": tags, "point": point
                })
            continue

        if element_type == "way":
            raw_points = [local_xy(p["lat"], p["lon"]) for p in element.get("geometry", [])]
            if len(raw_points) < 2:
                continue

            if "highway" in tags:
                for segment_index, run in enumerate(clip_polyline(raw_points)):
                    roads.append({
                        "id": element_id, "segment": segment_index,
                        "type": tags.get("highway", "road"),
                        "name": tags.get("name", ""),
                        "surface": tags.get("surface", ""),
                        "width": tags.get("width", ""),
                        "tags": tags, "points": run
                    })

            if ("building" in tags or "building:part" in tags) and element_id not in relation_outer_ids:
                clipped = clip_polygon(raw_points)
                if clipped:
                    buildings.append({
                        "id": element_id,
                        "type": tags.get("building", tags.get("building:part", "yes")),
                        "name": tags.get("name", ""),
                        "tags": tags, "points": clipped
                    })

            if "barrier" in tags:
                for segment_index, run in enumerate(clip_polyline(raw_points)):
                    barriers.append({
                        "id": element_id, "segment": segment_index,
                        "type": tags.get("barrier", "yes"),
                        "tags": tags, "points": run
                    })

            if "waterway" in tags:
                for segment_index, run in enumerate(clip_polyline(raw_points)):
                    waterways.append({
                        "id": element_id, "segment": segment_index,
                        "type": tags.get("waterway", "stream"),
                        "tags": tags, "points": run
                    })

            poi_type = tags.get("amenity", tags.get("shop", tags.get("tourism", tags.get("historic", ""))))
            if poi_type:
                poi_polygon = clip_polygon(raw_points)
                if poi_polygon:
                    centre_x = sum(point[0] for point in poi_polygon) / len(poi_polygon)
                    centre_z = sum(point[1] for point in poi_polygon) / len(poi_polygon)
                    pois.append({
                        "id": element_id, "element_type": "way",
                        "name": tags.get("name", ""),
                        "type": poi_type, "tags": tags,
                        "point": [round(centre_x, 2), round(centre_z, 2)],
                        "footprint": poi_polygon
                    })

            if tags.get("natural") == "tree_row":
                for segment_index, run in enumerate(clip_polyline(raw_points)):
                    tree_rows.append({
                        "id": element_id, "segment": segment_index,
                        "tags": tags, "points": run
                    })

            if "landuse" in tags or tags.get("natural") in ["wood", "scrub", "grassland", "water", "wetland"]:
                clipped_area = clip_polygon(raw_points)
                if clipped_area:
                    landcover.append({
                        "id": element_id,
                        "type": tags.get("landuse", tags.get("natural", tags.get("leisure", "unknown"))),
                        "tags": tags,
                        "points": clipped_area
                    })

        elif element_type == "relation" and "building" in tags:
            for member_index, member in enumerate(element.get("members", [])):
                if member.get("type") != "way" or member.get("role") != "outer":
                    continue
                raw_points = [local_xy(p["lat"], p["lon"]) for p in member.get("geometry", [])]
                if len(raw_points) < 3:
                    continue
                clipped = clip_polygon(raw_points)
                if clipped:
                    buildings.append({
                        "id": element_id, "member": member_index,
                        "type": tags.get("building", "yes"),
                        "name": tags.get("name", ""),
                        "tags": tags, "points": clipped
                    })

    for element in landcover_data.get("elements", []):
        if element.get("type") != "way":
            continue
        tags = element.get("tags", {})
        if ("landuse" not in tags
                and tags.get("natural") not in ["wood", "scrub", "grassland", "water", "wetland"]
                and tags.get("leisure") not in ["garden", "park", "playground", "pitch"]):
            continue
        raw_points = [local_xy(p["lat"], p["lon"]) for p in element.get("geometry", [])]
        if len(raw_points) < 3:
            continue
        clipped = clip_polygon(raw_points)
        if clipped:
            landcover.append({
                "id": element.get("id"),
                "type": tags.get("landuse", tags.get("natural", "unknown")),
                "tags": tags,
                "points": clipped
            })

    output = {
        "source": "© OpenStreetMap contributors",
        "licence": "Open Database License (ODbL) 1.0",
        "centre": {"lat": LAT0, "lon": LON0},
        "bounds_geo": {"south": SOUTH, "west": WEST, "north": NORTH, "east": EAST},
        "local_bounds": {
            "min_x": round(MIN_X, 2), "max_x": round(MAX_X, 2),
            "min_z": round(MIN_Z, 2), "max_z": round(MAX_Z, 2)
        },
        "roads": roads, "buildings": buildings,
        "barriers": barriers, "waterways": waterways, "tree_rows": tree_rows, "landcover": landcover,
        "street_lights": street_lights, "trees": trees,
        "utility_poles": utility_poles, "pois": pois,
        "stats": {
            "road_segments": len(roads), "building_footprints": len(buildings),
            "barriers": len(barriers), "waterways": len(waterways), "tree_rows": len(tree_rows), "landcover": len(landcover),
            "street_lights": len(street_lights), "trees": len(trees),
            "utility_poles": len(utility_poles), "pois": len(pois)
        }
    }

    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(project_root, "data")
    os.makedirs(data_dir, exist_ok=True)
    output_path = os.path.join(data_dir, "novy_redant_osm.json")
    with open(output_path, "w", encoding="utf-8") as file:
        json.dump(output, file, ensure_ascii=False, separators=(",", ":"))

    print("Imported OSM features: " + json.dumps(output["stats"], ensure_ascii=False))
    print("Source: © OpenStreetMap contributors, ODbL 1.0")


if __name__ == "__main__":
    main()
