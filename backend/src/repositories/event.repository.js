import mongoose from 'mongoose';
import { Event } from '../models/Event.js';

const DEFAULT_POPULATE = [
  { path: 'category', select: 'name slug icon color isActive' },
  { path: 'organizer', select: 'name email avatar role' },
];

export const eventRepository = {
  create: async (data) => {
    const event = await Event.create(data);
    return event.populate(DEFAULT_POPULATE);
  },

  findById: (id, { populate = true } = {}) => {
    const q = Event.findById(id);
    return populate ? q.populate(DEFAULT_POPULATE) : q;
  },

  findByIdOrSlug: (idOrSlug) => {
    const q = mongoose.isValidObjectId(idOrSlug)
      ? Event.findById(idOrSlug)
      : Event.findOne({ slug: String(idOrSlug).toLowerCase() });
    return q.populate(DEFAULT_POPULATE);
  },

  deleteById: (id) => Event.findByIdAndDelete(id),

  async findPaginated({ filter = {}, sort = { date: 1 }, skip = 0, limit = 12 }) {
    const [items, total] = await Promise.all([
      Event.find(filter).populate(DEFAULT_POPULATE).sort(sort).skip(skip).limit(limit),
      Event.countDocuments(filter),
    ]);
    return { items, total };
  },
};
