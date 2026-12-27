# SKORESTREAM — League Broadcast Suite

Professional 16:9 football broadcast control room for Android Chrome and installable PWA.

## Version 0.4.0
- Landscape 16:9 production monitor and broadcast control room
- Cinematic SKORE opening and animated transition stingers
- Top-left scorebug: team emblems, names, score, league and match time
- Upload home/away crests and organization logo
- Team lineups and full match officials data
- Full-screen scenes: matchday, team lineups, referees, halftime and sponsor spot
- Sponsor/ad library: multiple creatives, full-screen ad break or on-air corner banner
- Match clock, score controls, match event lower thirds and period selector
- Recording of composited program canvas with microphone audio
- Match moment markers and replay queue (playback is most reliable after recording stops)
- Local persistence of match metadata, logos and sponsor assets
- PWA manifest, landscape preference and offline application shell

## Browser
https://lolokhoev.github.io/CLUB-GUESS/skorestream/

## How to prepare a match
1. Open **Команды** and set team names, upload emblems and organization logo.
2. Enter each team lineup one player per line in the format: `number; player name; position`.
3. Fill in the referee team.
4. Open **Графика** and choose the matchday, team intro, officials or halftime scenes.
5. Add partner creatives under **Реклама**, select the sponsor and play a full-screen break or an on-air banner.
6. Start the camera and local recording. The scorebug and graphic scenes are composited into the program canvas.

## Limitations
- Browser mode does not send RTMP/SRT to a platform. Native Android media integration is required for a real network live stream.
- Browser-based MediaRecorder replay seeking is device-dependent. Stop recording before replay playback for the most reliable result.
- Uploaded images and match setup are stored locally in the browser on this device. They are not synced to another phone.
- A secure HTTPS origin and camera/microphone permissions are required. Android Chrome is the primary target.
- Orientation lock can require a manual phone rotation depending on the browser.
