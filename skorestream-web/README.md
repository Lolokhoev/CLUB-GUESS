# SKORESTREAM 0.9 — Clean Matchday Studio

SKORESTREAM is a football match preparation and broadcast control room for Android Chrome and an installable PWA. Match preparation stays portrait; entering the live desk requests full-screen landscape 16:9.

## Version 0.9 — simplified matchday workflow

### Seven clear work areas
- **Матч** — competition, date, kickoff, venue, score, clock, added time, periods, goals, cards, substitutions and penalty shootout.
- **Команды** — team names, English three-letter broadcast codes, transparent PNG crests, starting line-ups, substitutes, coaches, player card and match officials.
- **Эфир** — camera and microphone sources, preview/program control, transition and recording status.
- **Графика** — scoreboard visibility, pre-match/half-time/full-time scenes, lower thirds and sponsor creatives.
- **Статистика** — match statistics, event protocol, league table, player-of-the-match data, season scorers and assists.
- **Повторы** — moment markers, match-minute search, replay speed, full-screen replay, live PIP and freeze frame.
- **Настройки** — video resolution, frame rate, recording quality, local-save status and match reset.

### TV-style scorebug
- The upper-left live scorebug is intentionally minimal: ALT 0 : 0 BAR on one green horizontal strip.
- Club codes are always rendered in Latin uppercase. A code is entered in the Команды tab; when left blank, a three-letter code is automatically transliterated from the team name.
- The scorebug has no club crests, team names, sponsor logos or competition title.
- A white match-clock card sits directly below the green strip. It shows the full match clock (45:00, 90:00, etc.); the added-time value is shown beneath it as a separate green +5 tag.
- Club crests are reserved for presentation scenes: before kick-off, at half-time and after the final whistle. PNG transparency and original aspect ratio are preserved.

### Match operations
- First-half, second-half and extra-time clock with a pause/resume control.
- Added-time value, independent of the running match clock.
- Separate penalty-shootout score, round and kicking-team selector.
- Goal, assist, yellow-card, red-card and substitution event capture.
- Event protocol with team, player, assist, period and match minute.

### Player and season centre
- Match player list is built from starting line-ups and substitutes. Goals, assists and cards are derived from registered events.
- Season name is configurable. Goals, assists and disciplinary events are accumulated locally by season and player.
- Broadcast scenes for match statistics, league standings and season scorer/assist leaderboards.
- Match report JSON and season CSV export.

### Replay desk
- Mark moments during local recording.
- Select replay speed from 0.25× to 2× and configure footage before and after the selected event.
- Search a recorded moment by match minute, seconds and period using the recorded clock timeline.
- Full-frame replay, smaller picture-in-picture replay over the live canvas and pause/freeze-frame control.
- Replay collection queue and local WebM recording export.

### Portrait preparation and landscape live
1. Open the studio in Chrome. Keep the phone portrait while preparing the match.
2. In Команды, enter the names and optional three-letter English codes, then upload transparent PNG crests and fill in the squads.
3. In Матч, set the competition, date, venue, score, timer and events.
4. Tap НАЧАТЬ ЭФИР. The app requests full-screen landscape mode and camera permission.
5. The live scorebug shows only the two club codes and score, plus the clock and added-time tag.
6. If the browser cannot lock orientation, follow the on-screen prompt and rotate the phone manually.

## Browser

https://lolokhoev.github.io/CLUB-GUESS/skorestream/

## Local data

Match setup, emblems, match events and season statistics are stored in the browser on this device. They are not synchronised to another phone or uploaded to a cloud database. Export match reports and season CSV files before clearing browser data or changing devices.

## Important limitations

- The browser/PWA version provides the visual production desk, camera preview and local WebM recording. It does **not** send an RTMP/SRT stream directly to VK Video.
- The separate Android RTMP foundation is not yet fully integrated with the complete scorebug, all broadcast scenes, season data and replay controls.
- PIP or seeking within an unfinished MediaRecorder recording is browser/device dependent. Replay after recording stops is more reliable.
- The match-minute replay search works from the clock timeline captured while local recording is active. It cannot find footage that was not recorded.
- The web app selects one camera input at a time; it does not mix several physical cameras simultaneously.
- The camera and microphone require HTTPS permissions. Android Chrome is the primary target.
- Match and season data remain local to the current browser/device.
