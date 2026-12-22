import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function start() {
  try {
    await connectDB(env.mongoUri);
    console.log('Connected to MongoDB');

    app.listen(env.port, () => {
      console.log(`OpsAtlas API listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start OpsAtlas server:', err);
    process.exit(1);
  }
}

start();
