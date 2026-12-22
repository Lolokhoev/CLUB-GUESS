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
- The combined current-squad snapshot contains **4,772 player records** and **150 club records with crest URLs**; after merging with the curated career history, the game has **4,878 player records**.
- Squad snapshots were refreshed between **20 and 22 December 2026**, depending on competition. Exact timestamps are stored in `teams.js` as `CLUB_GUESS_DATA_STATUS.updatedByLeague`.
- The current squad feed includes the player's current club, position, shirt number and the available age, nationality and appearance fields.
- The curated career dataset is kept to support historical club questions. The current squad data adds each player's latest registered club; it does **not** invent or reconstruct every past transfer. A player with only a current-squad record may only score for that known current club until reliable career history is added.

## Run locally
Open `index.html` through a local static web server. For installation as a PWA, publish the site over HTTPS.

## Important limitations
This version is a local browser game. AI opponents and the 4v4 team mode are simulations, not remote users. Private rooms, friend invitations, real-time matches between people, persistent accounts, global leaderboards, server-side anti-cheat and tournaments require a trusted online backend and are not yet enabled. Local profiles and statistics are stored in the browser on the current device.


## Private rooms — next online stage
The repository now includes a Firebase Realtime Database room-lobby scaffold:
- Anonymous sign-in (players do not need to register to join a room).
- Private 8-character room codes.
- Room size options: 2, 4 or 8 players.
- Live participant list and host identification.
- Per-player write rules and host-only room-level writes.

The lobby is inactive until a Firebase Web App config is added to `firebase-config.js`, Anonymous Authentication is enabled, and the rules from `database.rules.json` are published in Realtime Database. Follow [FIREBASE_SETUP.md](./FIREBASE_SETUP.md).

Firebase lists a no-cost Realtime Database allowance on Spark of 1 GB stored data and 10 GB/month downloads. This is a quota, not unlimited hosting. Do not upgrade to Blaze for this setup.

The current online milestone is the room lobby only. Shared rounds, synchronized timers, team scoring and server-verified answers are not yet implemented. The current client-managed score model is not cheat-proof and must not be used for official rankings or prize competitions.


## Brand and data note
Club names, competition names and crests are used for identification in an unofficial football trivia project. They remain the property of their respective clubs and rights holders. CLUB GUESS is not affiliated with or endorsed by those organizations. Current squad and crest metadata is supplied by the StrikerAPI data feed; coverage and timestamps vary by competition.
