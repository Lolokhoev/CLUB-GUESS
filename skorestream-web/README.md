# SKORESTREAM 0.8 — Matchday Broadcast Studio

SKORESTREAM is a football match preparation and broadcast control room for Android Chrome and installable PWA. Match setup is designed for portrait use; the live production desk opens in full-screen landscape 16:9.

## Version 0.8

### Match preparation and live mode
- Portrait-first match setup in the same studio: competition, date, kickoff time, venue, teams, three-letter club codes, crests and line-ups.
- The **НАЧАТЬ ЭФИР** control switches to the landscape production desk, requests full-screen mode and requests Android screen orientation lock. If the browser does not support orientation lock, the app displays a rotate-phone guide.
- A quick live-mode control is also available in the header.
- Live mode starts the camera preview when permission is granted; the operator can also switch camera, record locally and return to match setup.

### Broadcast identity and scorebug
- Ingushetia-inspired dark green and white visual identity with restrained emerald accents.
- Two-row upper-left scoreboard: one row per team, three-letter code, square white-backed crest, score, period, match minute and configured added-time label.
- PNG-only club crest uploads. Transparent PNG is preserved; program graphics place each crest on a clean white plate without stretching its proportions.
- Green/white transition backgrounds, match-day and line-up scenes, official cards, lower-thirds and sponsor overlays.

### Match operations
- Score controls, first half, second half and extra-time clock.
- Added-time display setting.
- Penalty shootout mode with independent penalty score, round and kicking-team selector.
- Goal, assist, yellow-card, red-card and substitution event capture.
- Event log stores the team, player, assist, match period and match minute.

### Player and season centre
- Match player list is built from the starting line-up and substitutes, with goals, assists and card counts derived from registered events.
- Season name is configurable. Goals, assists and disciplinary events are accumulated locally by season and player.
- Season top-scorers and assist-leaders graphics, plus CSV export.
- Editable league standings remain available as a broadcast scene and match report data.

### Replay desk
- Mark match moments during local recording.
- Select replay speed from 0.25× to 2× and configure footage before and after the selected event.
- Search a recorded match moment by match minute, seconds and period using the recorded clock timeline.
- Full-frame replay, a smaller picture-in-picture replay over the live program canvas and a pause/freeze-frame control.
- Replay collection queue and local WebM recording export.

## Run in a browser

Open:

https://lolokhoev.github.io/CLUB-GUESS/skorestream/

On a phone:
1. Open the studio in Chrome.
2. Keep the phone portrait while entering match data.
3. Upload team crests as PNG, enter the line-ups and set the three-letter broadcast codes.
4. Tap **НАЧАТЬ ЭФИР**. The app requests full-screen landscape mode and camera permission.
5. If the browser cannot lock orientation, follow the on-screen prompt and rotate the phone manually.

## Local data

Match setup, emblems, match events and season statistics are stored in the browser on this device. They are not synchronised to another phone or uploaded to a cloud database. Export match reports and season CSV files before clearing browser data or changing devices.

## Important limitations

- The browser/PWA version provides the visual production desk, camera preview and local WebM recording. It does **not** send an RTMP/SRT stream directly to VK Video.
- The separate Android RTMP foundation is not yet fully integrated with this browser scorebug, all broadcast scenes, season data and replay controls. Do not treat the browser's landscape live mode as a confirmed VK network broadcast.
- The browser Replay/PIP controls use MediaRecorder chunks and media seeking. Playback while a recording is still open depends on the Android browser and device; after stopping the recording it is generally more reliable.
- The match-minute replay search works from the clock timeline captured while local recording is active. It cannot find footage that was not recorded.
- The web app selects one camera input at a time; it does not mix several physical cameras simultaneously.
- The camera and microphone require HTTPS permissions. Android Chrome is the primary target.
