# CLUB GUESS

Mobile-first football trivia game. Three club crests appear in each round; identify players who represented the displayed clubs.

## Gameplay
- 1 point: the player represented one displayed club.
- 2 points: the player represented two displayed clubs.
- 3 points: the player represented all three displayed clubs.
- Match lengths: 5, 10 or 15 rounds.
- Difficulty: Easy (25 seconds), Normal (15 seconds), Hard (10 seconds).

## Modes
- **Against AI:** compete against three simulated opponents.
- **Training:** play without opponents.
- **4v4 team match:** the user and three simulated teammates play against four simulated opponents.
- **Four-choice mode:** select one player card instead of typing a name.

## Easier answers
- Player suggestions appear after typing two or more characters.
- Search accepts names and aliases in Russian or Latin characters.
- A player can be selected with one tap; full English spelling is not required.
- The suggestion card shows the player's current club and position where available.

## Data snapshot — 22 December 2026
- Current registered squads for the 2026/27 season are bundled for eight competitions: Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Saudi Pro League, Eredivisie and Primeira Liga.
- The combined snapshot contains **4,772 player records** and **150 club records with crest URLs**.
- Squad snapshots were refreshed between **20 and 22 December 2026**, depending on competition. Exact timestamps are stored in `teams.js` as `CLUB_GUESS_DATA_STATUS.updatedByLeague`.
- The current squad feed includes the player's current club, position, shirt number and the available age, nationality and appearance fields.
- The curated career dataset is kept to support historical club questions. The current squad data adds each player's latest registered club; it does **not** invent or reconstruct every past transfer. A player with only a current-squad record may only score for that known current club until reliable career history is added.

## Run locally
Open `index.html` through a local static web server. For installation as a PWA, publish the site over HTTPS.

## Important limitations
This version is a local browser game. AI opponents and the 4v4 team mode are simulations, not remote users. Private rooms, friend invitations, real-time matches between people, persistent accounts, global leaderboards, server-side anti-cheat and tournaments require a trusted online backend and are not yet enabled. Local profiles and statistics are stored in the browser on the current device.
