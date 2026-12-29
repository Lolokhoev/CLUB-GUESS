# SKORESTREAM 0.12.0 — Integrated Graphics Kit

SKORESTREAM is a football match preparation and broadcast control room for Android Chrome and an installable PWA. Match preparation stays portrait; entering the live desk requests full-screen landscape 16:9.

## Version 0.11 — Compact controls

- Every main control card can be collapsed or expanded using its own button.
- Match opens on score/clock and event entry; match metadata and penalty shootout controls can be expanded when needed.
- Team identity and starting line-ups are separate foldable areas. Home and away squads and tactical formation controls can be opened independently.
- Graphics gallery opens first; scorebug, banners and sponsor controls remain folded until needed.
- Statistics, replay and settings sections use the same compact card pattern.
- Main control UI uses a black/forest-green/white palette.

## Single scene selection and Preview/Program desk

- **Graphics** is the scene library: Matchday, Home XI, Away XI, Half-Time, Full-Time, Officials, Player, Season, Match Stats and League Table.
- Choose one scene in Graphics, then open **Эфир**.
- **Эфир** has the single Preview/Program monitor and the one TAKE button. After TAKE the Director tab stays open so the operator can keep monitoring Program, camera and recording.
- Duplicate scene-output actions were removed from Teams and Statistics. Data remains in those tabs; scene selection and output are managed centrally.
- The second preview canvas and the second TAKE button were removed.
- The extra lower-third input in Match was removed. Manual lower-thirds are managed in Graphics.
- The duplicate WebM download in Replay was removed; the main toolbar owns recording download.

## Canva templates — pending supplied artwork

The previous automatic poster generator has been removed from the visible interface because its artwork did not match the user's approved reference designs. The final Matchday, Starting XI and match-result scenes will use the user's own Canva PNG templates.

Prepare background-only PNG designs with empty areas where SKORESTREAM should place variable content. Do not bake in club names, scores, player names, dates, match times, team emblems or player portraits; these are inserted from match data and uploaded assets.

Recommended master Canva artboards:
- Matchday / pre-match: 1920 × 1080 (16:9).
- Starting XI: 1920 × 1080 (16:9), one design reused for home and away.
- Half-Time / Full-Time result: 1920 × 1080 (16:9), one shared background reused for both.
- Optional player-of-the-match card: 1920 × 1080 (16:9).
- Optional statistics / league table: 1920 × 1080 (16:9), with a clear empty content area.

The live scorebug remains native app graphics and does not need a Canva background. It uses three-letter Latin team codes, score, match clock and the separate added-time value.

## Tactical formation editor

- Formation presets: 4-3-3, 4-4-2, 4-2-3-1, 3-5-2, 3-4-3 and 4-1-4-1.
- Each team has its own formation and editable mini pitch.
- Drag player markers using a mouse or touch to adjust player positions.
- Custom coordinates are saved locally and used in the full-screen Starting XI scene.
- Player names and numbers are read from the starting XI lists; substitutes and coach are presented in a separate side panel.

## Seven work areas

- **Матч** — competition, date, kickoff, venue, score, clock, added time, periods, goals, cards, substitutions and penalty shootout.
- **Команды** — team names, English three-letter codes, transparent PNG crests, line-ups, formation editor, substitutes, coaches, player card and match officials.
- **Эфир** — the only Preview/Program monitor, camera and microphone sources, TAKE transition and recording status.
- **Графика** — one scene library, on-air scorebug, lower thirds and sponsor creatives.
- **Статистика** — match statistics, event protocol, league table, player-of-the-match data, season scorers and assists.
- **Повторы** — moment markers, match-minute search, replay speed, full-screen replay, live PIP and freeze frame.
- **Настройки** — video resolution, frame rate, recording quality, local-save status and match reset.

## Run on a phone

1. Open the studio in Chrome. Keep the phone portrait while preparing the match.
2. Open each card with **РАЗВЕРНУТЬ** only when you need its controls.
3. In **Команды**, enter the names, codes, transparent PNG crests and starting line-ups.
4. Choose a formation for each team. Drag the shirt-number markers on the mini pitch to adjust positions.
5. In **Графика**, choose a scene. Open **Эфир**, review the single Preview monitor and press TAKE.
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


## Version 0.12 — Integrated graphics kit

- Bundle 17 vector SVG master templates in `graphics/templates.json.gz`.
- Load and render SVG masters in the single Preview/Program canvas.
- Matchday, lineups, halftime, fulltime, match statistics and standings receive dynamic match data.
- The lineup template is used for 4-3-3; the existing tactical canvas remains available for other formations.
- The live scorebug uses two stacked club rows, three-letter Latin codes, score and match minute (including `45+2′` / `90+5′`), without crests.
- Match event graphics cover goals, substitutions, yellow/red cards and penalty shootout.
- Lower third and replay PIP use the matching vector frame templates.
- Export Matchday graphics to Instagram 4:5 and Story 9:16 PNG.
- All templates are bundled locally for PWA/offline use.

The web/PWA version still does not publish RTMP to VK Video. Native Android direct RTMP is separate and must be tested against a real VK broadcast before being described as operational.
