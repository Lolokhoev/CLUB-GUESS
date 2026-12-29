# SKORESTREAM 0.10 — Graphics Lab

SKORESTREAM is a football match preparation and broadcast control room for Android Chrome and an installable PWA. Match preparation stays portrait; entering the live desk requests full-screen landscape 16:9.

## Version 0.10 — Graphics Lab and Tactical Board

### Graphics Lab
- One visual gallery for Matchday, Home XI, Away XI, Half-Time, Full-Time, Officials, Player and Season scenes.
- A dedicated 16:9 canvas preview for the selected scene.
- One-action take-to-program from the selected graphic.
- Export matchday, team starting XI, half-time and full-time graphics as PNG:
  - 1920 × 1080 (16:9 broadcast)
  - 1440 × 1800 (4:5 Instagram post)
  - 1080 × 1920 (9:16 Story / vertical)
- Posters are drawn from match fields, stored team crests and current line-up data; no separate background image is required.

### Tactical formation editor
- Formation presets: 4-3-3, 4-4-2, 4-2-3-1, 3-5-2, 3-4-3 and 4-1-4-1.
- Each team has its own formation and editable mini pitch.
- Drag player markers using a mouse or touch to adjust player positions.
- Custom coordinates are saved locally and used in the full-screen Starting XI scene and exported poster.
- Player names and numbers are read from the starting XI lists; substitutes and coach are presented in a separate side panel.

### TV-style scorebug
- The upper-left live scorebug remains intentionally minimal: ALT 0 : 0 BAR on one green horizontal strip.
- Club codes are Latin uppercase. A code is entered in the Teams tab; when left blank, a three-letter code is automatically transliterated from the team name.
- No club crests, team names, sponsor logos or competition title are shown in the live scorebug.
- A white match-clock card sits directly below the strip. Added time appears in a separate green +5 tag.
- Club crests are reserved for Matchday, Half-Time and Full-Time presentation scenes.

### Seven work areas
- **Матч** — competition, date, kickoff, venue, score, clock, added time, periods, goals, cards, substitutions and penalty shootout.
- **Команды** — team names, English three-letter codes, transparent PNG crests, line-ups, formation editor, substitutes, coaches, player card and match officials.
- **Эфир** — camera and microphone sources, preview/program control, transition and recording status.
- **Графика** — graphics gallery, on-air scorebug, lower thirds and sponsor creatives.
- **Статистика** — match statistics, event protocol, league table, player-of-the-match data, season scorers and assists.
- **Повторы** — moment markers, match-minute search, replay speed, full-screen replay, live PIP and freeze frame.
- **Настройки** — video resolution, frame rate, recording quality, local-save status and match reset.

### Match operations and player statistics
- First-half, second-half and extra-time clock with pause/resume.
- Added-time display setting and separate penalty shootout score.
- Goal, assist, yellow-card, red-card and substitution event capture.
- Match player list from starting XI and substitutes; event statistics are tracked by player.
- Season name is configurable. Goals, assists and disciplinary events are accumulated locally by season and player.
- Broadcast scenes for match statistics, league standings and season scorer/assist leaderboards.
- Match report JSON and season CSV export.

### Replay desk
- Mark moments during local recording.
- Select replay speed from 0.25× to 2× and configure footage before and after the selected event.
- Search a recorded moment by match minute, seconds and period using the recorded clock timeline.
- Full-frame replay, smaller picture-in-picture replay over the live canvas and pause/freeze-frame control.
- Replay collection queue and local WebM recording export.

## Run on a phone
1. Open the studio in Chrome. Keep the phone portrait while preparing the match.
2. In **Команды**, enter the names and optional three-letter English codes, upload transparent PNG crests and fill in the squads.
3. Choose a formation for each team. Drag the shirt-number markers on the mini pitch to adjust positions.
4. In **Графика**, choose a scene and inspect the preview. Use **ВЫВЕСТИ В ЭФИР** to take it live.
5. For a poster, select the scene and output size, then use **СОХРАНИТЬ PNG**.
6. Tap **НАЧАТЬ ЭФИР** to request full-screen landscape mode and camera permission.

## Browser

https://lolokhoev.github.io/CLUB-GUESS/skorestream/

## Local data

Match setup, emblems, formation positions, match events and season statistics are stored in the browser on this device. They are not synchronised to another phone or uploaded to a cloud database. Export match reports and season CSV files before clearing browser data or changing devices.

## Important limitations

- The browser/PWA version provides the visual production desk, camera preview and local WebM recording. It does **not** send an RTMP/SRT stream directly to VK Video.
- The separate Android RTMP foundation is not yet fully integrated with the complete scorebug, all broadcast scenes, season data and replay controls.
- PIP or seeking within an unfinished MediaRecorder recording is browser/device dependent. Replay after stopping the recording is more reliable.
- The match-minute replay search works from the clock timeline captured while local recording is active. It cannot find footage that was not recorded.
- The web app selects one camera input at a time; it does not mix several physical cameras simultaneously.
- The camera and microphone require HTTPS permissions. Android Chrome is the primary target.
- Match, season and tactical formation data remain local to the current browser/device.
