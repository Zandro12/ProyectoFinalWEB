import mongoose from 'mongoose';

// Cada archivo de prueba trabaja en su propia base de datos para aislarse de los demás.
export async function connectTestDB(name) {
  const url = new URL(process.env.TEST_MONGODB_URI || process.env.MONGODB_URI);
  url.pathname = `/${name}`;
  const uri = url.toString();
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function clearTestDB() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

export async function dropTestDB() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
