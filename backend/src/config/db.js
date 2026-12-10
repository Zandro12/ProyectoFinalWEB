/**
 * Conexión a MongoDB vía Mongoose, con manejo de un problema de DNS conocido
 * en Windows al resolver URIs "mongodb+srv://".
 */
import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

/** Conecta a MongoDB usando la URI de env.mongoUri; reintenta con DNS públicos si falla la resolución SRV. */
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

/** Cierra la conexión activa a MongoDB (usado en el apagado ordenado del servidor y en pruebas). */
export async function disconnectDB() {
  await mongoose.disconnect();
}
