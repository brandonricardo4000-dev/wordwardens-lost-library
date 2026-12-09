import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { CoopRoom } from './rooms/CoopRoom.js';

const port = Number(process.env.PORT) || 2567;

const gameServer = new Server({
  transport: new WebSocketTransport({
    pingInterval: 10000,
    pingMaxRetries: 3,
    maxPayload: 4096,
  }),
  // Register health and informational routes through the same HTTP router
  // that Colyseus uses for its /matchmake endpoints.
  express: (app) => {
    app.get('/healthz', (_request, response) => {
      response.status(200).json({
        service: 'wordwardens-multiplayer',
        status: 'ok',
      });
    });
    app.get('/', (_request, response) => {
      response.status(200).type('text/plain').send('Wordwardens multiplayer service');
    });
  },
});

gameServer.define('wordwardens_coop', CoopRoom);

await gameServer.listen(port);
console.log('Wordwardens multiplayer listening on port ' + port);
