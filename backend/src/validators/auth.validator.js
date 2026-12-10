// Esquemas Zod para los endpoints de /api/auth (registro, login, verificación
// de email, recuperación/cambio de contraseña, login con Google y perfil).
import { z } from 'zod';

const email = z.email('Email inválido').trim().toLowerCase();

// Mínimo 8 caracteres, al menos una letra y un número.
export const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña es demasiado larga')
  .regex(/[A-Za-z]/, 'La contraseña debe contener al menos una letra')
  .regex(/\d/, 'La contraseña debe contener al menos un número');

// Registro público: el rol es opcional y solo puede ser attendee u organizer
// (nunca admin, que se asigna solo manualmente/por seed).
export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
    email,
    password: passwordSchema,
    role: z
      .enum(['attendee', 'organizer'], { error: 'Rol inválido: solo attendee u organizer' })
      .optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string().min(1, 'La contraseña es obligatoria'),
  }),
});

// El token viaja en el enlace del correo como hex de 64 caracteres (SHA-256 en claro, ver utils/tokens.js).
const token = z.string().trim().regex(/^[a-f0-9]{64}$/, 'Token inválido');

export const verifyEmailSchema = z.object({
  body: z.object({ token }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({ email }),
});

export const resetPasswordSchema = z.object({
  body: z.object({ token, password: passwordSchema }),
});

export const googleTokenSchema = z.object({
  body: z.object({
    credential: z.string().trim().min(20, 'Credencial de Google inválida'),
  }),
});

export const updateProfileSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'El nombre es muy corto').max(80).optional(),
      avatar: z.url('URL de avatar inválida').nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Debes enviar al menos un campo para actualizar',
    }),
});

// currentPassword es opcional porque una cuenta creada con Google no tiene password local.
export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().optional(),
    newPassword: passwordSchema,
  }),
});
