/**
 * Script de datos iniciales (seed): crea las categorías por defecto, un
 * usuario admin y uno organizador de demo, y algunos eventos de ejemplo si
 * la base de datos está vacía. Es idempotente (usa upsert / "si no existe, créalo"),
 * por lo que se puede ejecutar varias veces sin duplicar datos.
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { Category } from '../models/Category.js';
import { Event } from '../models/Event.js';
import { User } from '../models/User.js';
import { EVENT_STATUS, ROLES } from './constants.js';
import { slugify } from './pagination.js';

// Categorías base que siempre deben existir en la plataforma.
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

/** Inserta (si faltan) las categorías por defecto, el admin/organizador demo y eventos de ejemplo. */
export async function seedInitialData() {
  // findOneAndUpdate + upsert: crea la categoría solo si no existe un documento con ese slug.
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

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Administrador EventHub',
      email: adminEmail,
      password: adminPassword,
      role: ROLES.ADMIN,
      isEmailVerified: true,
      isActive: true,
    });
    console.log(`[seed] Admin creado: ${adminEmail}`);
  }

  const orgEmail = 'organizador@eventhub.local';
  let organizer = await User.findOne({ email: orgEmail });
  if (!organizer) {
    organizer = await User.create({
      name: 'Productora EventHub CR',
      email: orgEmail,
      password: 'OrgEventHub123',
      role: ROLES.ORGANIZER,
      isEmailVerified: true,
      isActive: true,
    });
    console.log(`[seed] Organizador demo creado: ${orgEmail}`);
  }

  if ((await Event.countDocuments()) === 0) {
    const techCat = await Category.findOne({ slug: 'tecnologia-e-innovacion' });
    const musicCat = await Category.findOne({ slug: 'conciertos-y-musica' });
    const businessCat = await Category.findOne({ slug: 'negocios-y-networking' });

    const daysFromNow = (d) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);

    await Event.create([
      {
        title: 'Costa Rica Full Stack Summit',
        description:
          'Conferencia anual sobre arquitectura moderna con Vue 3, Node.js, MongoDB y servicios serverless en la nube.',
        category: techCat._id,
        location: 'Centro de Convenciones, San José',
        modality: 'hibrido',
        date: daysFromNow(14),
        endDate: daysFromNow(15),
        capacity: 150,
        availableSpots: 150,
        price: 0,
        currency: 'CRC',
        status: EVENT_STATUS.PUBLISHED,
        organizer: organizer._id,
      },
      {
        title: 'Festival Sinfónico Indie Nocturno',
        description:
          'Una noche al aire libre con bandas nacionales e invitados especiales en formato acústico y sinfónico.',
        category: musicCat._id,
        location: 'Anfiteatro Parque Viva, Alajuela',
        modality: 'presencial',
        date: daysFromNow(25),
        capacity: 300,
        availableSpots: 300,
        price: 15000,
        currency: 'CRC',
        status: EVENT_STATUS.PUBLISHED,
        organizer: organizer._id,
      },
      {
        title: 'Encuentro de Startups y Emprendimiento Tech',
        description:
          'Espacio de networking, rondas relámpago de pitch y paneles con fundadores de Centroamérica.',
        category: businessCat._id,
        location: 'Escazú Village, San José',
        modality: 'presencial',
        date: daysFromNow(32),
        capacity: 80,
        availableSpots: 80,
        price: 5000,
        currency: 'CRC',
        status: EVENT_STATUS.PUBLISHED,
        organizer: organizer._id,
      },
    ]);
    console.log('[seed] 3 eventos iniciales creados');
  }

  console.log(`[seed] Categorías verificadas (${DEFAULT_CATEGORIES.length})`);
}

// Permite ejecutar este archivo directamente desde la terminal con: npm run seed
if (process.argv[1]?.endsWith('seed.js')) {
  connectDB()
    .then(() => seedInitialData())
    .then(() => disconnectDB())
    .catch((err) => {
      console.error('[seed] Error:', err);
      process.exit(1);
    });
}
