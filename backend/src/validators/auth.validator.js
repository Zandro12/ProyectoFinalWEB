import { z } from 'zod';

const email = z.email('Email inválido').trim().toLowerCase();

// Mínimo 8 caracteres, al menos una letra y un número.
export const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña es demasiado larga')
  .regex(/[A-Za-z]/, 'La contraseña debe contener al menos una letra')
  .regex(/\d/, 'La contraseña debe contener al menos un número');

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
