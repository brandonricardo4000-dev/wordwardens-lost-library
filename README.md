# WORDWARDENS — The Lost Library (V7)

A modular Three.js Scripture-adventure prototype. The player explores an authored medieval valley, gathers four Echo Seal fragments by solving Scripture trials, returns them to the Waystone, and unlocks the Hollow King's fortress.

## Run locally
- `npm install`
- `npm run dev`
- Open the local URL printed by Vite.

The app uses Three.js, camera-controls and Rapier 3D. Environment and character GLB files load from their publishers' public CDNs, so WebGL2 and an internet connection are required.

## Controls
- WASD / arrows: move relative to camera
- Shift: sprint
- Space: jump
- Drag: orbit camera; wheel: zoom
- E: interact
- M: field map
- C: Scripture Codex
- J: Field Journal
- Esc: pause

## Design
Four guardians represent fear, deceit, pride and despair. Each Scripture challenge has a clue, hint, verse, reference and application. The guardians can be approached in any order. Solving a trial recovers a fragment; the player must return it to the Waystone. The final fortress remains sealed until all four truths are restored.

## Cooperative multiplayer

A first cooperative adventure mode is included on the development branch. It uses a dedicated Colyseus WebSocket service in the `multiplayer-server/` directory and the browser client in `src/Multiplayer.js`.

- Private rooms for 2–4 players, joined by sharing the room invite code.
- Host-controlled launch after every connected player marks ready.
- Synchronized remote characters, alias nameplates and a short reconnect window.
- Three shared trials: Scriptorium Accord, paired Echo Plates, and Hall of Voices.
- No public chat, direct messages, open voice, or public room browser.
- Co-op adventure progress is separate from official Bible Knowledge League scoring.

Run the server locally in a separate terminal:

    cd multiplayer-server
    npm install
    npm start

Then run the Vite frontend as usual. It defaults to `http://localhost:2567` for the co-op server. For a hosted frontend, set `VITE_MULTIPLAYER_URL` to the HTTPS URL of a persistent Node.js multiplayer host and redeploy the preview.

The multiplayer server is not a Vercel serverless function. See [multiplayer-server/README.md](multiplayer-server/README.md) for deployment and operations. Room state is held in memory on one server instance; persistent accounts, school rosters, teacher tools and official competition scoring are not part of this first co-op slice.

## Limits
This is a browser-playable vertical slice, not a finished commercial game. The player uses a kinematic capsule controller and authored collision volumes; imported environment meshes do not yet all have detailed per-mesh colliders. Full NPC schedules, interior transition streaming, save slots and production-ready competitive assessment are not included. Multiplayer movement is rate-limited and position-validated by the room server, while local collision and character physics remain simulated in the browser.