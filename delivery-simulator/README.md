# Delivery Simulator

Standalone Godot 4 first-person delivery simulator prototype for Android phones, with a colorful Roblox-inspired low-poly style.

## Current vertical slice
- Small procedural town, road, sidewalks, houses, trees and street lamps.
- First-person CharacterBody3D movement.
- Desktop controls: WASD, mouse look, Shift to sprint, E to interact.
- Touch controls: left virtual joystick, right-side swipe camera, action/sprint/jump buttons.
- First delivery loop: collect a parcel at the blue kiosk, take it to the marked customer, earn 75 coins.
- Godot Compatibility renderer for mobile devices.

## Run
Open this folder in Godot 4.3 or later and run scenes/main.tscn.

## Mobile
Configure the project for landscape orientation before Android export. Configure Android export templates in Godot. Test on a real device; performance and touch layout must be verified on POCO X6.

## Roadmap
1. Vehicle driving and courier bicycle.
2. More districts, route navigation and customer NPCs.
3. Inventory, upgrades, garage and shop.
4. Save/load, daily missions and progression.
5. Audio, animations, polish and Android release.

No paid services, external APIs or paid assets are required.
