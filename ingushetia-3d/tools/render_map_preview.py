#!/usr/bin/env python3
"""Render a self-contained top-down SVG preview of the imported OSM village map."""
import html
import json
import math
import os
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "novy_redant_osm.json")
OUTPUT_PATH = os.path.join(ROOT, "data", "novy_redant_map_preview.svg")

WIDTH = 1800
HEIGHT = 1500
MARGIN = 54
SIDEBAR = 390
GAP = 32
MAP_WIDTH = WIDTH - SIDEBAR - GAP - MARGIN * 2
MAP_HEIGHT = HEIGHT - MARGIN * 2
LABEL_FONT = 12


def esc(value):
    return html.escape(str(value), quote=True)


def polygon_points(points, transform):
    return " ".join(
        f"{transform(float(point[0]), float(point[1]))[0]:.1f},{transform(float(point[0]), float(point[1]))[1]:.1f}"
        for point in points
    )


def main():
    if not os.path.exists(DATA_PATH):
        raise SystemExit(f"Missing OSM data: {DATA_PATH}")

    with open(DATA_PATH, "r", encoding="utf-8") as file:
        data = json.load(file)

    bounds = data.get("local_bounds", {})
    min_x = float(bounds.get("min_x", -900))
    max_x = float(bounds.get("max_x", 900))
    min_z = float(bounds.get("min_z", -950))
    max_z = float(bounds.get("max_z", 950))
    span_x = max(max_x - min_x, 1)
    span_z = max(max_z - min_z, 1)

    map_left = MARGIN
    map_top = MARGIN
    scale = min(MAP_WIDTH / span_x, MAP_HEIGHT / span_z)
    drawn_width = span_x * scale
    drawn_height = span_z * scale
    offset_x = map_left + (MAP_WIDTH - drawn_width) * 0.5
    offset_y = map_top + (MAP_HEIGHT - drawn_height) * 0.5

    def transform(x, z):
        return (
            offset_x + (x - min_x) * scale,
            offset_y + (z - min_z) * scale,
        )

    parts = []
    parts.append(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" viewBox="0 0 {WIDTH} {HEIGHT}">'
    )
    parts.append("""
<defs>
  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#d9ddcf" stroke-width="1"/>
  </pattern>
  <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#283027" flood-opacity="0.15"/>
  </filter>
</defs>
<style>
  text { font-family: "DejaVu Sans", "Arial", sans-serif; }
  .heading { font-size: 30px; font-weight: 700; fill: #202a23; }
  .subheading { font-size: 15px; fill: #586356; }
  .section { font-size: 17px; font-weight: 700; fill: #263128; }
  .small { font-size: 13px; fill: #5c665a; }
  .street-label { font-size: 11px; font-weight: 600; fill: #4a5148; paint-order: stroke; stroke: #f5f3e8; stroke-width: 4px; stroke-linejoin: round; }
  .house-number { font-size: 8px; fill: #666b60; }
  .poi-label { font-size: 11px; font-weight: 700; fill: #283126; paint-order: stroke; stroke: #f5f3e8; stroke-width: 3px; stroke-linejoin: round; }
  .legend { font-size: 13px; fill: #394237; }
</style>
""")
    parts.append(f'<rect width="{WIDTH}" height="{HEIGHT}" fill="#f3f1e7"/>')
    parts.append(
        f'<rect x="{map_left}" y="{map_top}" width="{MAP_WIDTH}" height="{MAP_HEIGHT}" rx="16" fill="#e9e9dc" stroke="#c6cbbb" stroke-width="1.5" filter="url(#soft-shadow)"/>'
    )
    parts.append(
        f'<rect x="{map_left}" y="{map_top}" width="{MAP_WIDTH}" height="{MAP_HEIGHT}" rx="16" fill="url(#grid)" opacity="0.55"/>'
    )

    def add_polygon(points, fill, stroke="#b3b5a7", stroke_width=0.8, opacity=1.0):
        if len(points) < 3:
            return
        coords = polygon_points(points, transform)
        parts.append(
            f'<polygon points="{coords}" fill="{fill}" fill-opacity="{opacity}" stroke="{stroke}" stroke-width="{stroke_width}" stroke-linejoin="round"/>'
        )

    # Land-use polygons first; mapped boundaries only, no guessed yard parcels.
    land_colors = {
        "residential": "#d9d1bd",
        "farmland": "#d2d7ad",
        "farmyard": "#d0c4a4",
        "allotments": "#b9d1a3",
        "garages": "#c7c4b8",
        "forest": "#88a783",
        "wood": "#91ad89",
        "orchard": "#a7bd8e",
        "meadow": "#c1d19e",
        "grass": "#c7d7a4",
        "grassland": "#c7d7a4",
        "garden": "#a9c28d",
        "park": "#a4c196",
        "playground": "#dfd39a",
        "pitch": "#a9c78e",
        "village_green": "#a4c196",
        "recreation_ground": "#a4c196",
        "industrial": "#c4c6bf",
        "commercial": "#d2c8b7",
        "cemetery": "#adc29f",
        "water": "#9cc9d4",
        "wetland": "#a9cdd0",
        "scrub": "#a8bd91",
    }
    for area in data.get("landcover", []):
        add_polygon(
            area.get("points", []),
            land_colors.get(str(area.get("type", "")), "#c9cdbb"),
            stroke="#a9b29d",
            stroke_width=0.8,
            opacity=0.62,
        )

    # OSM buildings retain their surveyed footprints.
    building_type_colors = {
        "house": "#e4d6c3",
        "residential": "#dfd2bd",
        "apartments": "#d5c8b7",
        "school": "#d4c7a6",
        "retail": "#d3c3a9",
        "industrial": "#c5c6bf",
        "warehouse": "#c5c6bf",
        "garage": "#c9c4b8",
        "shed": "#c9c4b8",
        "greenhouse": "#c4d5ba",
    }
    buildings = data.get("buildings", [])
    for building in buildings:
        tags = building.get("tags", {})
        kind = str(building.get("type", "yes"))
        fill = building_type_colors.get(kind, "#e0d7c8")
        if tags.get("amenity") == "place_of_worship":
            fill = "#e7dfc9"
        elif tags.get("amenity") == "community_centre":
            fill = "#d5c5a7"
        elif tags.get("amenity") == "fuel":
            fill = "#c8d2cf"
        add_polygon(building.get("points", []), fill, "#777e72", 0.9, 0.96)

        house_number = tags.get("addr:housenumber")
        if house_number:
            points = building.get("points", [])
            if points:
                cx = sum(float(point[0]) for point in points) / len(points)
                cz = sum(float(point[1]) for point in points) / len(points)
                sx, sy = transform(cx, cz)
                parts.append(
                    f'<text class="house-number" x="{sx:.1f}" y="{sy + 3:.1f}" text-anchor="middle">{esc(house_number)}</text>'
                )

    # Roads are layered over land and buildings. Service access lanes use earth tones.
    road_widths = {
        "motorway": 8.5, "trunk": 8.0, "primary": 7.6, "secondary": 6.2,
        "tertiary": 5.7, "residential": 4.7, "unclassified": 4.2,
        "living_street": 4.0, "service": 2.8, "track": 2.6,
        "footway": 1.6, "path": 1.4, "pedestrian": 1.8,
    }
    road_colors = {
        "motorway": "#8f7770", "trunk": "#a48b6f", "primary": "#b39b74",
        "secondary": "#c0aa7d", "tertiary": "#c8b78f",
        "residential": "#d1c4a4", "unclassified": "#cdbf9e",
        "living_street": "#cdbf9e", "service": "#ae9a73",
        "track": "#a38d66", "footway": "#ad9d7e", "path": "#ad9d7e",
        "pedestrian": "#ad9d7e",
    }
    for road in data.get("roads", []):
        points = road.get("points", [])
        if len(points) < 2:
            continue
        coords = " ".join(
            f"{transform(float(point[0]), float(point[1]))[0]:.1f},{transform(float(point[0]), float(point[1]))[1]:.1f}"
            for point in points
        )
        kind = str(road.get("type", "residential"))
        color = road_colors.get(kind, "#cdbf9e")
        width = road_widths.get(kind, 3.2)
        surface = str(road.get("surface", "")).lower()
        if surface in ["gravel", "unpaved", "dirt", "earth", "ground", "compacted"]:
            color = "#a58b60"
        parts.append(
            f'<polyline points="{coords}" fill="none" stroke="#f8f5e9" stroke-width="{width + 2.2:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
        )
        parts.append(
            f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="{width:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
        )

        # Place each real OSM street name on its longest mapped road segment.
        road_name = str(road.get("name", "")).strip()
        if road_name:
            longest_segment = None
            longest_length = 0.0
            for index in range(len(points) - 1):
                p0 = points[index]
                p1 = points[index + 1]
                length = math.hypot(float(p1[0]) - float(p0[0]), float(p1[1]) - float(p0[1]))
                if length > longest_length:
                    longest_length = length
                    longest_segment = (p0, p1)
            if longest_segment and longest_length >= 35.0:
                p0x, p0y = transform(float(longest_segment[0][0]), float(longest_segment[0][1]))
                p1x, p1y = transform(float(longest_segment[1][0]), float(longest_segment[1][1]))
                label_x = (p0x + p1x) * 0.5
                label_y = (p0y + p1y) * 0.5 - 4.0
                angle = math.degrees(math.atan2(p1y - p0y, p1x - p0x))
                if angle > 90.0:
                    angle -= 180.0
                elif angle < -90.0:
                    angle += 180.0
                parts.append(
                    f'<text class="street-label" x="{label_x:.1f}" y="{label_y:.1f}" text-anchor="middle" dominant-baseline="middle" transform="rotate({angle:.1f} {label_x:.1f} {label_y:.1f})">{esc(road_name)}</text>'
                )

    # Mapped barriers only. No synthetic parcel outlines are drawn.
    for barrier in data.get("barriers", []):
        points = barrier.get("points", [])
        if len(points) < 2:
            continue
        coords = " ".join(
            f"{transform(float(point[0]), float(point[1]))[0]:.1f},{transform(float(point[0]), float(point[1]))[1]:.1f}"
            for point in points
        )
        parts.append(
            f'<polyline points="{coords}" fill="none" stroke="#565f55" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5 2"/>'
        )

    # OSM waterway lines.
    for way in data.get("waterways", []):
        points = way.get("points", [])
        if len(points) < 2:
            continue
        coords = " ".join(
            f"{transform(float(point[0]), float(point[1]))[0]:.1f},{transform(float(point[0]), float(point[1]))[1]:.1f}"
            for point in points
        )
        parts.append(
            f'<polyline points="{coords}" fill="none" stroke="#6aaec0" stroke-width="3.1" stroke-linecap="round"/>'
        )

    # Distinct POIs from mapped nodes/ways.
    poi_colors = {
        "place_of_worship": "#7f5a85",
        "community_centre": "#a36a4e",
        "school": "#577da0",
        "shelter": "#7a786b",
        "fuel": "#a45b48",
        "outpost": "#4b8b73",
    }
    poi_labels = {
        "place_of_worship": "Мечеть",
        "community_centre": "Дом культуры",
        "school": "Школа",
        "shelter": "Остановка",
        "fuel": "АЗС",
        "outpost": "Пункт выдачи",
    }
    poi_counts = Counter()
    for poi in data.get("pois", []):
        point = poi.get("point", [])
        if len(point) < 2:
            continue
        kind = str(poi.get("type", ""))
        px, py = transform(float(point[0]), float(point[1]))
        color = poi_colors.get(kind, "#555d52")
        name = str(poi.get("name", "")).strip() or poi_labels.get(kind, "Объект")
        poi_counts[kind] += 1
        parts.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="5.5" fill="{color}" stroke="#fff9ec" stroke-width="1.5"/>')
        parts.append(f'<text class="poi-label" x="{px + 8:.1f}" y="{py - 7:.1f}">{esc(name)}</text>')

    # Named road list in the side panel; all names come directly from OSM tags.
    road_names = sorted({
        str(road.get("name", "")).strip()
        for road in data.get("roads", [])
        if str(road.get("name", "")).strip()
    })

    # North arrow and scale bar.
    north_x = map_left + MAP_WIDTH - 58
    north_y = map_top + 62
    parts.append(f'<path d="M {north_x} {north_y + 27} L {north_x} {north_y - 19} M {north_x} {north_y - 19} L {north_x - 8} {north_y - 5} M {north_x} {north_y - 19} L {north_x + 8} {north_y - 5}" stroke="#344136" stroke-width="3" fill="none"/>')
    parts.append(f'<text x="{north_x}" y="{north_y - 29}" text-anchor="middle" class="section">N</text>')
    scale_length = 100.0 * scale
    bar_x = map_left + 36
    bar_y = map_top + MAP_HEIGHT - 35
    parts.append(f'<line x1="{bar_x}" y1="{bar_y}" x2="{bar_x + scale_length:.1f}" y2="{bar_y}" stroke="#283229" stroke-width="5"/>')
    parts.append(f'<line x1="{bar_x}" y1="{bar_y - 6}" x2="{bar_x}" y2="{bar_y + 6}" stroke="#283229" stroke-width="2"/>')
    parts.append(f'<line x1="{bar_x + scale_length:.1f}" y1="{bar_y - 6}" x2="{bar_x + scale_length:.1f}" y2="{bar_y + 6}" stroke="#283229" stroke-width="2"/>')
    parts.append(f'<text x="{bar_x}" y="{bar_y - 12}" class="small">100 м</text>')

    side_x = map_left + MAP_WIDTH + GAP
    parts.append(f'<text x="{side_x}" y="82" class="heading">НОВЫЙ РЕДАНТ</text>')
    parts.append(f'<text x="{side_x}" y="112" class="subheading">План по открытым геоданным</text>')
    parts.append(f'<text x="{side_x}" y="158" class="section">Слои карты</text>')

    legend = [
        ("#e0d7c8", "Контуры зданий"),
        ("#d1c4a4", "Жилые улицы"),
        ("#ae9a73", "Подъезды и проезды"),
        ("#91ad89", "Лесные зоны"),
        ("#c7d7a4", "Озеленённые зоны"),
        ("#565f55", "Ограждения OSM"),
        ("#6aaec0", "Водные объекты"),
        ("#7f5a85", "Мечети"),
        ("#577da0", "Школы и общественные объекты"),
    ]
    y = 190
    for color, label in legend:
        parts.append(f'<rect x="{side_x}" y="{y - 11}" width="18" height="12" rx="2" fill="{color}"/>')
        parts.append(f'<text x="{side_x + 28}" y="{y}" class="legend">{esc(label)}</text>')
        y += 28

    y += 12
    parts.append(f'<text x="{side_x}" y="{y}" class="section">Импортированные данные</text>')
    y += 30
    stats = data.get("stats", {})
    stats_lines = [
        (stats.get("road_segments", len(data.get("roads", []))), "дорожных участков"),
        (stats.get("building_footprints", len(buildings)), "контуров зданий"),
        (stats.get("barriers", len(data.get("barriers", []))), "линий ограждений"),
        (stats.get("utility_poles", len(data.get("utility_poles", []))), "опор"),
        (stats.get("pois", len(data.get("pois", []))), "точек интереса"),
    ]
    for value, label in stats_lines:
        parts.append(f'<text x="{side_x}" y="{y}" class="legend"><tspan font-weight="700">{esc(value)}</tspan> {esc(label)}</text>')
        y += 25

    y += 15
    parts.append(f'<text x="{side_x}" y="{y}" class="section">Названия улиц OSM</text>')
    y += 27
    for road_name in road_names:
        parts.append(f'<text x="{side_x}" y="{y}" class="small">{esc(road_name)}</text>')
        y += 20
        if y > HEIGHT - 110:
            parts.append(f'<text x="{side_x}" y="{y}" class="small">…</text>')
            break

    parts.append(
        f'<text x="{MARGIN}" y="{HEIGHT - 14}" class="small">© OpenStreetMap contributors · ODbL 1.0 · Схема не является кадастровым планом; отдельные дворовые границы не нанесены.</text>'
    )
    parts.append("</svg>")

    with open(OUTPUT_PATH, "w", encoding="utf-8") as file:
        file.write("\n".join(parts))

    print(f"Rendered top-down map preview: {OUTPUT_PATH}")
    print(
        f"Features: {len(data.get('roads', []))} roads, "
        f"{len(buildings)} buildings, "
        f"{len(data.get('barriers', []))} barriers, "
        f"{len(data.get('pois', []))} POIs."
    )


if __name__ == "__main__":
    main()
