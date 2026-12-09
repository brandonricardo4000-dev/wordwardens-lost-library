# Wordwardens multiplayer service

This is the dedicated, authoritative WebSocket service for the browser game. It is separate from the Vite/Vercel frontend because the game needs persistent room state and stable WebSocket sessions.

## Run locally

    cd multiplayer-server
    npm install
    npm start

The service listens on port 2567. Its health check is http://localhost:2567/healthz.

In the frontend, Vite defaults to http://localhost:2567 during local development. For a hosted frontend, set the Vercel environment variable:

    VITE_MULTIPLAYER_URL=https://YOUR-HOSTED-MULTIPLAYER-SERVICE

The Colyseus SDK upgrades the HTTPS endpoint to a secure WebSocket connection. Redeploy the frontend after setting the variable.

## Hosting

Deploy this directory as a persistent Node.js service or container, not as a Vercel serverless function. Configure the host to use npm install as its build command and npm start as its start command. Set its listening port through PORT; the platform must allow long-lived WebSocket connections. Add the service URL to the Vercel project as VITE_MULTIPLAYER_URL.

Do not put database service-role keys or other secrets in the browser. This initial co-op slice does not need a database: room state is authoritative while the room exists. Persistent accounts, school rosters, teacher controls and official competition records belong in a separate Supabase-backed phase.

## Current cooperative slice

- Private invite-only rooms with a maximum of four players.
- Host/guest roles, readiness checks and host-only launch.
- Server-side movement bounds and speed limiting.
- Remote player synchronization and a 25-second reconnect grace period.
- Three team trials: the Scriptorium Accord, paired Echo Plates in the Grove, and the Hall of Voices.
- No open chat, direct messaging, voice chat, public room browser or personal location data.

The three co-op trials are adventure progress only. They do not award official Bible Knowledge League points. Official season points must be issued by a separate authenticated assessment service.

## Operations

Use /healthz for platform health checks. Keep at least one server instance running for a live session. In-memory room state is not shared between multiple replicas; start with one instance until Redis presence/driver and cross-instance matchmaking are configured.
