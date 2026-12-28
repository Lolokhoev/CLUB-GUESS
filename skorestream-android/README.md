# SKORESTREAM Android

Development status: initial native RTMP activity added; automated Android build verification is pending.

Standalone Android streaming module for SKORESTREAM. This folder does not change the existing web studio or other apps in the repository.

## Current foundation

- Android landscape live camera preview.
- Direct RTMP publish URL composed from a server address and stream key copied from VK Video Studio.
- 1280×720, 30 FPS target with 3.5 Mbps video and 128 kbps audio defaults.
- Front/rear camera switching.
- Live connection state and throughput reporting from RootEncoder callbacks.
- AES-GCM encryption of server address and stream key using a non-exportable Android Keystore key.
- No VK password, VK ID login, relay server, or server-side key storage.

## Build

GitHub Actions builds a debug APK from this directory. The workflow uploads the APK as an artifact named skorestream-android-debug.

For a local Android build, use JDK 17 and Gradle 8.13:

    gradle :app:assembleDebug

## Important current limitations

- This module is the first native RTMP transport foundation. It streams the phone camera and microphone directly.
- The existing browser studio remains the place to prepare tournaments, teams, squads, officials and match graphics.
- Browser score graphics are not yet composited into this native RTMP output. That requires the next integration stage using RootEncoder's GL filter pipeline or Android screen-source pipeline.
- Background streaming service, replay buffer, multiple physical cameras, and full native graphics mixer are not implemented yet.
- Keep the app in the foreground during the test stream. Do not rely on background streaming yet.

## RTMP setup

1. Create a broadcast in VK Video Studio and copy the RTMP server address and stream key.
2. Enter the server address into the first field and the key into the second field.
3. Start the stream. The UI displays LIVE only after RootEncoder reports a successful RTMP connection.
4. Never share the stream key. It is not stored in GitHub or printed in logs.

RootEncoder is an open-source Android media streaming library. See its official repository for its supported protocols, examples and license:
https://github.com/pedroSG94/RootEncoder
