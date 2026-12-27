# SKORESTREAM Broadcast Studio

Horizontal 16:9 football broadcast control room for Android mobile browsers and an installable PWA.

## Version 0.3.0
- Landscape-first control room, fullscreen and orientation-lock request
- Cinematic animated opening splash and branded scene transitions
- 16:9 program canvas with animated score, league title, match clock and lower-thirds
- Camera preview, front/rear switching, camera resolution and FPS profiles
- Local WebM program recording with composited graphics and microphone audio
- Match events, period controls, match clock and score corrections
- Replay markers and sequential playlist controls
- PWA manifest, landscape preference, app icon and offline shell caching

## Browser URL
https://lolokhoev.github.io/CLUB-GUESS/skorestream/

## Known limitations
- RTMP/SRT live delivery is not implemented in the browser build; it needs the native Android media pipeline or an external relay.
- Replay seeking from a recording that is still in progress depends on the browser's MediaRecorder/WebM implementation. Test on the target phone before using it for a live match.
- Android Chrome is the primary target. HTTPS and camera/microphone permissions are required.
- Orientation lock is requested on fullscreen entry. Some browser versions may require rotating the device manually.
