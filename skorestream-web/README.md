# SKORESTREAM

Browser-based football live-studio prototype in Russian.

## Browser preview
After the GitHub Pages deployment completes:
https://lolokhoev.github.io/CLUB-GUESS/

## Current prototype
- Camera preview through browser permissions
- Camera switching
- Scoreboard rendered into the output canvas
- Match clock and event log
- Local WebM recording of the composited video
- Last-15-second replay with a simple branded stinger
- Replay can be switched into the composited preview/recording

## Limitations
- RTMP/SRT live streaming is not in this browser prototype. It requires the native Android media pipeline (StreamPack) or a streaming server.
- Mobile browsers differ in supported camera resolutions, codecs, and background behavior.
- Recording is kept in memory until downloaded; keep recording sessions short on phones.
