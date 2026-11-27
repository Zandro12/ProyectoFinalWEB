import { connectDB, disconnectDB } from '../config/db.js';
import { Category } from '../models/Category.js';
import { User } from '../models/User.js';
import { ROLES } from './constants.js';
import { slugify } from './pagination.js';

export const DEFAULT_CATEGORIES = [
  {
    name: 'Conciertos y Música',
    description: 'Festivales, recitales y presentaciones musicales en vivo.',
    icon: 'music',
    color: '#ec4899',
  },
  {
    name: 'Tecnología e Innovación',
    description: 'Conferencias, hackathons, talleres y meetups de desarrollo.',
    icon: 'cpu',
    color: '#4f46e5',
  },
  {
    name: 'Deportes y Bienestar',
    description: 'Carreras, torneos deportivos y clases al aire libre.',
    icon: 'trophy',
    color: '#10b981',
  },
  {
    name: 'Arte y Cultura',
    description: 'Teatro, exposiciones, cine y experiencias culturales.',
    icon: 'palette',
    color: '#f59e0b',
  },
  {
    name: 'Negocios y Networking',
    description: 'Seminarios empresariales, emprendimiento y ferias profesionales.',
    icon: 'briefcase',
    color: '#0ea5e9',
  },
  {
    name: 'Gastronomía',
    description: 'Catas, ferias gastronómicas y talleres culinarios.',
    icon: 'utensils',
    color: '#ef4444',
  },
];

export async function seedInitialData() {
  for (const item of DEFAULT_CATEGORIES) {
    const slug = slugify(item.name);
    await Category.findOneAndUpdate(
      { slug },
      { $setOnInsert: { ...item, slug, isActive: true } },
      { upsert: true, returnDocument: 'after' }
    );
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@eventhub.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminEventHub123';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await User.create({
      name: 'Administrador EventHub',
      email: adminEmail,
      password: adminPassword,
      role: ROLES.ADMIN,
      isEmailVerified: true,
      isActive: true,
    });
    console.log(`[seed] Admin creado: ${adminEmail}`);
  } else {
    console.log(`[seed] Admin ya existe: ${adminEmail}`);
  }

  console.log(`[seed] Categorías verificadas (${DEFAULT_CATEGORIES.length})`);
}

// Permite ejecutar directamente con: npm run seed
if (process.argv[1]?.endsWith('seed.js')) {
  connectDB()
    .then(() => seedInitialData())
    .then(() => disconnectDB())
    .catch((err) => {
      console.error('[seed] Error:', err);
      process.exit(1);
    });
}
