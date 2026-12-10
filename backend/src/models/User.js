import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES, ROLE_VALUES } from '../utils/constants.js';

/**
 * Cuenta de usuario de la plataforma (attendee/organizer/admin, ver RBAC en
 * middlewares/auth.js). Soporta login local (password hasheado con bcrypt) o
 * mediante Google OAuth (googleId).
 */
// En pruebas se usa un costo mínimo para que la suite sea rápida; en producción siempre 12.
const SALT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'El nombre es obligatorio'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'El email es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email inválido'],
    },
    // select:false -> nunca se devuelve en consultas salvo que se pida explícitamente.
    password: {
      type: String,
      minlength: 8,
      select: false,
    },
    role: {
      type: String,
      enum: ROLE_VALUES,
      default: ROLES.ATTENDEE,
    },
    avatar: { type: String },
    googleId: { type: String, index: true, sparse: true },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

// Índice para listados filtrados del admin (por rol y estado activo/inactivo).
userSchema.index({ role: 1, isActive: 1 });

// Hashea la contraseña solo si fue creada o modificada.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

// Compara una contraseña en texto plano contra el hash guardado (login local).
userSchema.methods.comparePassword = function comparePassword(candidate) {
  if (!this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

// Elimina datos sensibles al serializar.
userSchema.set('toJSON', {
  versionKey: false,
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
