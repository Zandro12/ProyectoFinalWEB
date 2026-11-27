import { User } from '../models/User.js';

// Capa de acceso a datos: los servicios no usan Mongoose directamente.
export const userRepository = {
  create: (data) => User.create(data),
  findById: (id) => User.findById(id),
  findByEmail: (email, { withPassword = false } = {}) => {
    const q = User.findOne({ email: email.toLowerCase() });
    return withPassword ? q.select('+password') : q;
  },
  findByGoogleId: (googleId) => User.findOne({ googleId }),
  updateById: (id, data) => User.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }),
  exists: (filter) => User.exists(filter),
};
