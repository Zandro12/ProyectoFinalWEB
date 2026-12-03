import { MongoMemoryServer } from 'mongodb-memory-server';

// Levanta una instancia de MongoDB en memoria para toda la suite.
// Si defines TEST_MONGODB_URI se usa esa instancia (por ejemplo un MongoDB local) en lugar de descargar una.
export default async function globalSetup() {
  if (process.env.TEST_MONGODB_URI) return;
  const server = await MongoMemoryServer.create();
  globalThis.__MONGO_SERVER__ = server;
  process.env.TEST_MONGODB_URI = server.getUri();
}
