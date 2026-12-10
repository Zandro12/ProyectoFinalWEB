import mongoose from 'mongoose';

// Tipos de token de un solo uso soportados por este modelo.
export const TOKEN_TYPES = Object.freeze({
  EMAIL_VERIFICATION: 'email_verification',
  PASSWORD_RESET: 'password_reset',
});

/**
 * Token de un solo uso con expiración (verificación de email y reset de contraseña).
 * Solo se guarda el hash SHA-256; el token en claro viaja únicamente en el enlace del correo.
 */
const authTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: Object.values(TOKEN_TYPES), required: true },
    // Hash SHA-256 del token enviado por correo; nunca se persiste el valor en claro.
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    // Marca de uso: si tiene valor, el token ya fue consumido y no puede reutilizarse.
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// TTL: limpia automáticamente los tokens vencidos.
authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthToken = mongoose.model('AuthToken', authTokenSchema);
