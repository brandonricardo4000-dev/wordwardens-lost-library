# WORDWARDENS: THE LOST LIBRARY — MASTER BUILD PROMPT

## Mission
Finish Wordwardens as a polished, mobile-friendly 3D biblical adventure in which exploration, story, Scripture, discernment and demonstrated understanding are the core gameplay. It must feel like a premium adventure game, not a website with a quiz attached and not a conventional physical-combat RPG.

Work in the existing repository and preserve its Three.js, Rapier, camera-controls, Vite, Supabase-ready progression architecture, Colyseus co-op foundation, authored valley, characters, story, Scripture Academy and saved progress. Do not rebuild from scratch or overwrite production.

## Player fantasy
The player enters a beautiful, mysterious valley to restore four Echo Seals and rescue Mira. The valley is alive: people have routines, clues lead to discoveries, guardians sense the learner and approach, and each encounter becomes a memorable Scripture trial. The player overcomes fear, deception, pride and despair through biblical understanding and faithful application—not weapons, damage or physical fighting.

## Core game loop
1. Explore a connected world with distinct regions, landmarks, hidden discoveries and authored paths.
2. Encounter characters and clues that introduce a story question.
3. Guardians detect the player, approach using obstacle-aware navigation, turn toward the player and stop at a comfortable interaction distance.
4. A guardian encounter automatically begins or clearly invites the player to begin. It must never stop at a floating label with no usable interaction.
5. Each encounter contains varied multi-stage tasks: Scripture recall, passage context, sequencing, matching, evidence selection, Scripture navigation, chronology and scenario application.
6. Correct responses explain why the answer is supported by the text. Incorrect responses give a useful hint and allow the learner to try again.
7. Completing an encounter restores a seal, gives learning XP, advances mastery and changes the world visually. No hit points, weapon strikes, damage or death animation are used to defeat Scripture guardians.
8. The four seals unlock the Hollow King's final synthesis trial, which tests evidence from the entire journey. The final antagonist is overcome through understanding, not a boss fight.

## Scripture and SDA curriculum
Use the repository's shared/curriculum/28-fundamental-beliefs.v1.json, src/Beliefs.js, src/BeliefAcademy.js, docs/BIBLE_KNOWLEDGE_LEAGUE_2027.md, shared/schemas/question-bank-item.schema.json and shared/assessment/weekly-league-blueprint.v1.json as the content and assessment foundation.

- Cover all 28 Seventh-day Adventist Fundamental Beliefs through the Academy and region-linked learning paths.
- Use Scripture as primary evidence; a belief statement is not a substitute for passage study.
- Provide foundational, intermediate and advanced questions.
- Vary interaction type, not merely wording.
- Preserve Bible references, explanation, hints, learning objective, belief number, skill and difficulty tags.
- Curated questions must be labelled draft/review until they have theological and educator approval.
- Never use uncontrolled live AI generation for scored biblical facts.
- The existing offline practice game may contain answer keys in client code. Do not use it for prize-bearing ranked competition. Ranked scoring requires server-generated challenges and private server-side answer keys as specified in the League design document.

## Guardian design
Each guardian has a recognizable silhouette, palette, approach speed, movement personality, voice cue and subject domain:
- Iron Warden — courage, trust, faith and the presence of God.
- Whisperer — Scripture, context, discernment and testing claims.
- Golden Sentinel — humility, grace, service, stewardship and Christian character.
- Ashen Scribe — resurrection, the Second Coming and the promise of restoration.
The guardians are distinct characters with varied question pools and encounter forms. Avoid samey repeated multiple-choice rounds. Select varied tasks and avoid recent repeats for each learner.

## World and presentation
- Start with a cinematic, full-screen game-title experience over the live 3D valley, with strong title hierarchy, immersive chapter art, clear Continue/New Journey/Co-op actions and excellent responsive mobile layout.
- Keep HUD readable and minimal on phones. Buttons must remain compact; movement uses a floating touch joystick that can start anywhere on the game surface.
- Use natural character locomotion, smooth turning, walking/running blends, sensible camera follow distance and camera obstruction handling. Walls/roofs should fade only when they block the view, then restore their materials.
- Guardians navigate around authored obstacles and never walk through houses or large props. The camera must not become trapped inside a roof or building.
- Each region should have its own ambience, lighting, visual landmarks, environmental puzzles and knowledge themes.
- Use the existing CC0 asset sources documented in ASSET_SOURCES.md where additional assets are needed. Reuse and instance geometry where possible. Do not pull unlicensed models or redistribute assets with unclear terms.

## Progression
- Keep learning XP, mastery and official League Points separate.
- Use the existing Seeker-to-Wordwarden level ladder and five mastery stages: Foundation, Comprehension, Evidence, Analysis and Synthesis.
- Scripture challenges and Academy study unlock meaningful discoveries, cosmetic armour, journal records and region access.
- The Holy Armour system may provide exploration/support benefits, but must never buy correctness or create pay-to-win advantage.
- No paid boosts, paid League Points, punitive streaks or grind-based progress.

## Multiplayer readiness
Preserve the existing private 2–4 player Colyseus architecture. Synchronize player movement, appearance, shared discoveries and co-op trial state with server-authoritative mutations. Keep public chat and direct messaging disabled in the initial release. Do not claim co-op is live until the persistent Colyseus host is deployed and configured.

## Engineering rules
- First inspect the architecture and reproduce the bug.
- Fix root causes rather than add isolated CSS or movement patches.
- Prefer small reusable modules and data-driven content.
- Keep the 3D scene performant on lower-end Android: instanced vegetation, throttled AI thinking, limited active NPCs, pooled effects, capped device pixel ratio and bounded allocations.
- Do not run expensive pathfinding or raycasts for every actor every frame.
- Dispose geometries, materials, mixers, event listeners and timers correctly.
- Validate every authored question: choices, answer, reference, explanation and interaction schema must agree.
- Preserve save compatibility and migrate old local progress safely.
- Keep production branch untouched. Commit to feature/wordwardens-v8-gameplay.
- Run the Vite production build, multiplayer module import, automated smoke tests and mobile viewport checks after changes.
- Inspect generated preview deployment state and logs before sharing a test link. A queued/building deployment is not ready.
- Never declare a feature complete based only on code generation; verify the actual code paths and report remaining device playtesting honestly.

## Release acceptance criteria
1. The opening screen looks and behaves like a game title screen on desktop and Android.
2. The player can move using a floating joystick anywhere on the canvas; action buttons remain compact and do not steal movement touches.
3. Character and camera remain visible around buildings, trees, mine structures and other large geometry.
4. Guardians visibly approach, navigate obstacles, stop near the learner and automatically start or clearly prompt a working Scripture trial.
5. Each guardian can present different question forms and avoid recently seen questions.
6. The final Hollow King challenge is a multi-stage Scripture synthesis encounter with no physical combat.
7. The 28-belief Academy tracks stage mastery and is accessible from the world HUD.
8. Save progress persists; repeat play does not grant duplicated Echo Seal rewards.
9. Vite build and automated tests pass; preview URL is verified READY.
10. Production is not changed until a release candidate passes human gameplay testing on Android and desktop.

## Immediate priority order
A. Make guardian approach-to-engagement reliable and testable.
B. Validate and polish the new multi-format Scripture encounter UI.
C. Expand question variety by reusing the 28-belief Academy pool without sacrificing doctrinal accuracy.
D. Improve the cinematic startup and in-game feedback.
E. Verify camera, controls, obstacle navigation and performance.
F. Run automated checks and publish an isolated preview for player testing.
