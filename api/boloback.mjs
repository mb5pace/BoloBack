import { createApp } from '../server.mjs';
import { createTursoDatabase } from '../turso.mjs';

const app = createApp(undefined, createTursoDatabase(process.env.TURSO_DATABASE_URL, process.env.TURSO_AUTH_TOKEN));

export default function handler(request, response) {
  return app.listeners('request')[0](request, response);
}
