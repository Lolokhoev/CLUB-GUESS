# SKORESTREAM 0.11 — Compact Studio

SKORESTREAM is a football match preparation and broadcast control room for Android Chrome and an installable PWA. Match preparation stays portrait; entering the live desk requests full-screen landscape 16:9.

## Version 0.11 — Compact controls and design-template preparation

### Compact interface
- Every main control card can be collapsed or expanded using its own button.
- Match opens on score/clock and event entry; match metadata and penalty shootout controls can be expanded when needed.
- Team identity and starting line-ups are separate foldable areas. Home and away squads and tactical formation controls can be opened independently.
- Graphics gallery opens first; scorebug, banners and sponsor controls remain folded until needed.
- Statistics, replay and settings sections use the same compact card pattern.
- Mobile controls use larger touch targets and a high-contrast green/white palette.

### Single graphics scene selector
- One gallery contains Matchday, Home XI, Away XI, Half-Time, Full-Time, Officials, Player, Season, Match Stats and League Table.
- The Director tab is now a clean preview/program desk. Choose the next scene in Graphics, then open the Director desk and take it to Program.
- Duplicate scene-output buttons were removed from Teams and Statistics. Data remains in those tabs; scene selection and output are managed centrally in Graphics.
- The extra lower-third input in the Match tab and the duplicate WebM download in Replay were removed. Manual lower-thirds are managed in Graphics; the main toolbar owns recording download.

### Canva templates — pending supplied artwork
The previous automatic poster generator has been removed from the visible interface because its artwork did not match the user's approved reference designs. The final Matchday, Starting XI and match-result scenes will be built using the user's own Canva PNG templates.

Prepare background-only PNG designs with empty areas where SKORESTREAM should place variable content. Do not bake in club names, scores, player names, dates, match times, team emblems or player portraits; these are inserted from match data and uploaded assets.

Recommended master Canva artboards:
- Matchday / pre-match: 1920 × 1080 (16:9).
- Starting XI: 1920 × 1080 (16:9), one design reused for home and away.
- Half-Time / Full-Time result: 1920 × 1080 (16:9), one shared background reused for both.
- Optional player-of-the-match card: 1920 × 1080 (16:9).
- Optional statistics / league table: 1920 × 1080 (16:9), with a clear empty content area.

The live scorebug remains native app graphics and does not need a Canva background. It uses three-letter Latin team codes, score, match clock and the separate added-time value.

### Tactical formation editor
- Formation presets: 4-3-3, 4-4-2, 4-2-3-1, 3-5-2, 3-4-3 and 4-1-4-1.
- Each team has its own formation and editable mini pitch.
- Drag player markers using a mouse or touch to adjust player positions.
- Custom coordinates are saved locally and used in the full-screen Starting XI scene.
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
- **Графика** — one scene gallery, on-air scorebug, lower thirds and sponsor creatives.
- **Статистика** — match statistics, event protocol, league table, player-of-the-match data, season scorers and assists.
- **Повторы** — moment markers, match-minute search, replay speed, full-screen replay, live PIP and freeze frame.
- **Настройки** — video resolution, frame rate, recording quality, local-save status and match reset.

### Match operations and player statistics
- First-half, second-half and extra-time clock with pause/resume.
- Added-time display setting and separate penalty shootout score.
- Goal, assist, yellow-card, red-card and substitution event capture.
- Match player list from starting XI and substitutes; event statistics are tracked by player.
- Season name is configurable. Goals, assists and disciplinary events are accumulated locally by season and player.
- Match report JSON and season CSV export.

### Replay desk
- Mark moments during local recording.
- Select replay speed from 0.25× to 2× and configure footage before and after the selected event.
- Search a recorded moment by match minute, seconds and period using the recorded clock timeline.
- Full-frame replay, smaller picture-in-picture replay over the live canvas and pause/freeze-frame control.
- Replay collection queue and local WebM recording export.

## Run on a phone
1. Open the studio in Chrome. Keep the phone portrait while preparing the match.
2. Open each card with **РАЗВЕРНУТЬ** only when you need its controls.
3. In **Команды**, enter the names, codes, transparent PNG crests and starting line-ups.
4. Choose a formation for each team. Drag the shirt-number markers on the mini pitch to adjust positions.
5. In **Графика**, choose a scene. Open **Эфир** to preview and take it to Program.
6. Tap **НАЧАТЬ ЭФИР** to request full-screen landscape mode and camera permission.

## Browser

https://lolokhoev.github.io/CLUB-GUESS/skorestream/

## Local data

Match setup, emblems, formation positions, match events and season statistics are stored in the browser on this device. They are not synchronised to another phone or uploaded to a cloud database. Export match reports and season CSV files before clearing browser data or changing devices.

## Important limitations

- The browser/PWA version provides the visual production desk, camera preview and local WebM recording. It does **not** send an RTMP/SRT stream directly to VK Video.
- Canva-designed scene templates have not yet been integrated; the app is waiting for the supplied PNG artwork.
- The separate Android RTMP foundation is not yet fully integrated with the complete scorebug, all broadcast scenes, season data and replay controls.
- PIP or seeking within an unfinished MediaRecorder recording is browser/device dependent. Replay after stopping the recording is more reliable.
- The match-minute replay search works from the clock timeline captured while local recording is active. It cannot find footage that was not recorded.
- The web app selects one camera input at a time; it does not mix several physical cameras simultaneously.
- The camera and microphone require HTTPS permissions. Android Chrome is the primary target.
- Match, season and tactical formation data remain local to the current browser/device.
