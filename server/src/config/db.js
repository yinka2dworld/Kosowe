import mongoose from 'mongoose';
import env from './env.js';

let databaseReady = false;

export async function connectDB(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    databaseReady = false;
    console.error('[mongo] connection error:', err.message);
  });
  mongoose.connection.on('disconnected', () => {
    databaseReady = false;
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
  });

  databaseReady = true;
  console.log(`[mongo] connected to ${mongoose.connection.name}`);
  return mongoose.connection;
}

export function isDatabaseReady() {
  return databaseReady && mongoose.connection.readyState === 1;
}

export async function disconnectDB() {
  databaseReady = false;
  await mongoose.disconnect();
}
