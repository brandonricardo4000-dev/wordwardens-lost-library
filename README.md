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

## Limits
This is a browser-playable vertical slice, not a finished commercial game. The player uses a kinematic capsule controller with simple collision volumes; imported environment meshes do not yet all have detailed per-mesh colliders. Full NPC schedules, interior transition streaming, save slots and multiplayer are not included.
