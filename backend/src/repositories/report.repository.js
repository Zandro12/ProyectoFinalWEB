import { Report } from '../models/Report.js';

const POPULATE_EVENT = { path: 'event', select: 'title slug date status' };

export const reportRepository = {
  create: async (data) => {
    const report = await Report.create(data);
    return report.populate(POPULATE_EVENT);
  },

  findById: (id) => Report.findById(id).populate(POPULATE_EVENT),

  async findPaginated({ filter = {}, skip = 0, limit = 10 }) {
    const [items, total] = await Promise.all([
      Report.find(filter).populate(POPULATE_EVENT).sort({ createdAt: -1, _id: 1 }).skip(skip).limit(limit),
      Report.countDocuments(filter),
    ]);
    return { items, total };
  },
};
