import { createHbysApp } from './app.js';

const { app, config, db } = createHbysApp();

const server = app.listen(config.port, () => {
  console.log(`HBYS API server running on http://localhost:${config.port} (env=${config.nodeEnv})`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
