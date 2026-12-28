# SKORESTREAM — League Broadcast Suite

Unified football broadcast control room: portrait match setup and landscape 16:9 live production in one installable PWA.

## Version 0.7.0 — Unified broadcast control room
- Unified landscape control room: match setup, team data, graphics and live operations stay in one set of tabs
- Landscape 16:9 production monitor and broadcast control room
- Cinematic SKORE opening and animated transition stingers
- Top-left scorebug: team emblems, names, score, league and match time
- Upload home/away crests and organization logo
- Dual-team pre-match lineup graphic: starting XI, substitutes, coaches, side-by-side
- Director desk with a separate Preview canvas and Cut / Take to Program
- Camera and microphone device selection, microphone gain, mute and level meter
- Match statistics overlays, editable league standings and JSON match report
- Player spotlight cards with photo, number, position and club crest
- Full-time result scene with final score
- Event protocol for goals, cards and substitutions
- Configurable local recording bitrate and audio routing
- Separate team intros and full match officials data
- Full-screen scenes: dual-team pre-match lineups, individual team intros, referees, halftime and sponsor spot
- Sponsor/ad library: multiple creatives, full-screen ad break or on-air corner banner
- Match clock, score controls, match event lower thirds and period selector
- Recording of composited program canvas with microphone audio
- Match moment markers, replay queue and slow-motion playback from 0.25× to 2× (playback is most reliable after recording stops)
- Local persistence of match metadata, logos and sponsor assets
- PWA manifest, responsive portrait/landscape layouts and offline application shell

## Browser
https://lolokhoev.github.io/CLUB-GUESS/skorestream/

## Portrait preparation
Open `prepare.html` from the browser app or tap the preparation icon in the studio header. Enter the competition, date, venue, teams, crests, squads, coaches, officials and graphics preferences. The page shares the existing local match data with the live studio and supports JSON export/import. Data stays in this browser on this device.

## How to prepare a match
1. Open **Матч** and fill in the competition, kickoff time, venue, team names and three-letter codes.
2. Open **Команды** and upload each crest, then enter the starting XI, substitutes and coaches. Player format: `number; player name; position`.
3. Add the referee team.
4. Open **Эфир** to select a preview scene and use Take to Program.
5. Use **Графика**, **Статистика**, **Партнёры** and **Повторы** during the match.
6. Start the camera and local recording. The scorebug and graphic scenes are composited into the program canvas.

## Limitations
- The browser version can select one video input at a time; it does not mix several physical cameras simultaneously.
- Direct RTMP/SRT platform streaming is not available in this browser build; native Android media integration or a streaming server is required.
- Browser mode does not send RTMP/SRT to a platform. Native Android media integration is required for a real network live stream.
- Browser-based MediaRecorder replay seeking is device-dependent. Stop recording before replay playback for the most reliable result.
- Uploaded images and match setup are stored locally in the browser on this device. They are not synced to another phone.
- A secure HTTPS origin and camera/microphone permissions are required. Android Chrome is the primary target.
- Orientation lock can require a manual phone rotation depending on the browser.
