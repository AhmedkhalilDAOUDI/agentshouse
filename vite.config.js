import { readFile } from 'node:fs/promises';
import { ROSTER } from './src/roster.js';
import { publicStatus } from './src/status.js';
import { publicEvents } from './src/workflow.js';

// Serves two files from the project folder, in development and in the built version. Each is cut
// down to the few fields the page may see before it leaves this computer’s disk.
const ids = ROSTER.map(({ id }) => id);
const FILES = { 'status.json': (data) => publicStatus(data, ids), 'events.json': (data) => ({ events: publicEvents(data, ids) }) };
const serveFiles = (server) => {
  for (const [name, visible] of Object.entries(FILES)) server.middlewares.use(`/${name}`, async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    try {
      response.end(JSON.stringify(visible(JSON.parse(await readFile(new URL(`./${name}`, import.meta.url), 'utf8')))));
    } catch (error) {
      response.statusCode = error.code === 'ENOENT' ? 404 : 500;
      response.end('{}');
    }
  });
};

export default {
  plugins: [{ name: 'house-files', configureServer: serveFiles, configurePreviewServer: serveFiles }],
  preview: { port: 4390 },
  build: { chunkSizeWarningLimit: 1000 },
};
