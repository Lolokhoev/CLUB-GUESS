#!/usr/bin/env python3
"""Download the public SRTM tile and crop terrain for Novy Redant.
Uses Python standard library only. Output: data/novy_redant_dem.json.
"""
import gzip
import json
import math
import os
import struct
import urllib.request

LAT0 = 43.47201
LON0 = 44.80733
SOUTH, WEST, NORTH, EAST = 43.4637, 44.7968, 43.4803, 44.8184
TILE_LAT, TILE_LON = 43, 44
TILE_NAME = "N43E044"
TILE_URLS = [
    f"https://s3.amazonaws.com/elevation-tiles-prod/skadi/N43/{TILE_NAME}.hgt.gz",
    f"https://elevation-tiles-prod.s3.amazonaws.com/skadi/N43/{TILE_NAME}.hgt.gz",
]

def local_x(lon):
    return round((lon - LON0) * 111320.0 * math.cos(math.radians(LAT0)), 2)

def local_z(lat):
    return round(-(lat - LAT0) * 111320.0, 2)

def download_tile():
    last_error = None
    for url in TILE_URLS:
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "IngushetiaPathOfMountains/0.1 terrain importer"})
            with urllib.request.urlopen(request, timeout=120) as response:
                compressed = response.read()
            raw = gzip.decompress(compressed)
            side = math.isqrt(len(raw) // 2)
            if side * side * 2 != len(raw) or side not in (3601, 1201):
                raise ValueError(f"Unexpected HGT dimensions: {len(raw)} bytes")
            print(f"Downloaded {TILE_NAME}: {side} x {side} elevation samples")
            return raw, side
        except Exception as exc:
            last_error = exc
            print(f"Download failed from {url}: {exc}")
    raise SystemExit(f"Could not download public SRTM tile: {last_error}")

def main():
    raw, side = download_tile()
    samples_per_degree = side - 1
    north_edge = TILE_LAT + 1
    west_edge = TILE_LON
    row_start = max(0, int(math.floor((north_edge - NORTH) * samples_per_degree)))
    row_end = min(side - 1, int(math.ceil((north_edge - SOUTH) * samples_per_degree)))
    col_start = max(0, int(math.floor((WEST - west_edge) * samples_per_degree)))
    col_end = min(side - 1, int(math.ceil((EAST - west_edge) * samples_per_degree)))

    rows = []
    latitudes = []
    longitudes = []
    for row in range(row_start, row_end + 1):
        lat = north_edge - row / samples_per_degree
        values = []
        for col in range(col_start, col_end + 1):
            offset = (row * side + col) * 2
            value = struct.unpack_from(">h", raw, offset)[0]
            values.append(value)
        rows.append(values)
        latitudes.append(round(lat, 8))
    for col in range(col_start, col_end + 1):
        longitudes.append(round(west_edge + col / samples_per_degree, 8))

    # Fill occasional SRTM voids (-32768) from the nearest valid sample in this crop.
    valid = [(r, c, value) for r, line in enumerate(rows) for c, value in enumerate(line) if value != -32768]
    if not valid:
        raise SystemExit("SRTM tile contains no valid elevations in the requested area.")
    for r, line in enumerate(rows):
        for c, value in enumerate(line):
            if value == -32768:
                nearest = min(valid, key=lambda item: (item[0] - r) ** 2 + (item[1] - c) ** 2)
                line[c] = nearest[2]

    elevations = [value for line in rows for value in line]
    project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(project_root, "data")
    os.makedirs(data_dir, exist_ok=True)
    output = {
        "source": "NASA SRTM 1 arc-second, distributed via AWS Terrain Tiles (Skadi)",
        "licence_note": "Public terrain tile distribution; retain source attribution.",
        "tile": TILE_NAME,
        "sample_spacing_arc_seconds": round(3600 / samples_per_degree, 2),
        "rows": len(rows),
        "columns": len(longitudes),
        "x": [local_x(lon) for lon in longitudes],
        "z": [local_z(lat) for lat in latitudes],
        "heights_m": rows,
        "min_elevation_m": min(elevations),
        "max_elevation_m": max(elevations),
        "bounds": {"south": SOUTH, "west": WEST, "north": NORTH, "east": EAST}
    }
    output_path = os.path.join(data_dir, "novy_redant_dem.json")
    with open(output_path, "w", encoding="utf-8") as file:
        json.dump(output, file, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved terrain grid {len(rows)} x {len(longitudes)} to {output_path}")
    print(f"Elevation range: {min(elevations)} to {max(elevations)} metres")

if __name__ == "__main__":
    main()
