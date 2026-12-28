# Delivery Simulator

A standalone Godot 4 first-person delivery simulator prototype for Android phones and modern browsers. It uses a colorful, Roblox-inspired low-poly style and free, procedural assets.

## Play in a browser

After the **Publish Delivery Simulator Pages** workflow succeeds, open:

https://lolokhoev.github.io/CLUB-GUESS/delivery-simulator/

The publisher workflow on `main` checks out the game from `feature/delivery-simulator` and deploys it through GitHub Pages. On a phone, use landscape orientation.

## Current gameplay
- Small procedural town, road, sidewalks, low-poly houses, trees and street lamps.
- First-person movement, keyboard/mouse support and mobile touch controls.
- Left virtual joystick, right-side camera swipe, action, sprint and jump buttons.
- A courier bicycle near the parcel kiosk. Approach it and press the action button to mount or dismount.
- Collect a parcel at the blue kiosk, deliver it to the active customer, earn 75 coins, then receive the next address.
- Wallet, completed orders and next address index save locally through Godot's `user://` storage.

## Controls
- **Mobile:** left joystick to move, swipe on the right half to look, green button to interact, blue buttons to sprint and jump.
- **Desktop browser:** WASD, mouse to look, Shift to sprint, E to interact, Space to jump.

## Run in Godot
Open this folder in Godot 4.3 or later and run `scenes/main.tscn`.

## Technical notes
- Godot Compatibility renderer.
- Browser export preset: `Web`.
- No paid services, external APIs or paid assets.
- Android performance and touch layout still require testing on a real POCO X6.
