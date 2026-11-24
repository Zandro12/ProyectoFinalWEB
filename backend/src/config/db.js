import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(env.mongoUri);
  } catch (err) {
    // En Windows algunos routers con DNS IPv6 local rechazan consultas SRV de Node (querySrv ECONNREFUSED).
    if (err?.message?.includes('querySrv ECONNREFUSED')) {
      dns.setServers(['1.1.1.1', '8.8.8.8']);
      await mongoose.connect(env.mongoUri);
    } else {
      throw err;
    }
  }
  console.log(`[db] Conectado a MongoDB (${mongoose.connection.name})`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
