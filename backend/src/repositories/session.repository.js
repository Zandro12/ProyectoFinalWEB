import { Session } from '../models/Session.js';

export const sessionRepository = {
  create: (data) => Session.create(data),
  findById: (id) => Session.findById(id),
  updateById: (id, data) => Session.findByIdAndUpdate(id, data, { returnDocument: 'after' }),
  revoke: (id) => Session.findByIdAndUpdate(id, { revokedAt: new Date() }),
  revokeAllForUser: (userId) =>
    Session.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() }),
};
