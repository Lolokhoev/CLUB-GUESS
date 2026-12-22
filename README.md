# CLUB GUESS

A mobile-first football trivia game. Players see three clubs and name footballers who represented one, two, or all three clubs.

## Scoring
- 1 point: the player represented one of the displayed clubs.
- 2 points: the player represented two of the displayed clubs.
- 3 points: the player represented all three displayed clubs.

## Planned first release
- Responsive browser game (installable as a PWA).
- 15-second answer timer.
- Solo practice and matches against local simulated opponents.
- 5, 10, or 15 rounds per match.
- Local profile and match statistics.

## Important limitations
This initial release is not an online multiplayer service. Private rooms, real-time matches, global leaderboards, anti-cheat, accounts synchronized across devices, and cash purchases require a trusted backend and separate implementation. Local bot scores and local statistics are not global rankings.

## Run locally
Open `index.html` through a local static web server. For deployment, publish the repository as a static site using a hosting provider that supports HTTPS.


## Local team mode
The current browser version includes a simulated 4-vs-4 team match: the user and three virtual teammates play against four virtual opponents. It is local simulation only and does not connect remote users. Real private rooms, team matchmaking, synchronized rounds, persistent accounts, anti-cheat, and global leaderboards require a live backend.
