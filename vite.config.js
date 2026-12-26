import { readFile } from 'node:fs/promises';

// Serves status.json from the project folder, in development and in the built version.
const serveStatus = (server) => {
  server.middlewares.use('/status.json', async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    try {
      response.end(await readFile(new URL('./status.json', import.meta.url)));
    } catch (error) {
      response.statusCode = error.code === 'ENOENT' ? 404 : 500;
      response.end('{}');
    }
  });
};

export default {
  plugins: [{ name: 'room-status', configureServer: serveStatus, configurePreviewServer: serveStatus }],
  preview: { port: 4390 },
  build: { chunkSizeWarningLimit: 900 },
};
