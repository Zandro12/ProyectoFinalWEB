import { Resend } from 'resend';
import { env } from '../config/env.js';
import { templates } from '../utils/emailTemplates.js';

const resend = env.mail.resendApiKey ? new Resend(env.mail.resendApiKey) : null;

/**
 * Envía un correo mediante Resend.
 * En test, o si no hay API key, no envía nada (solo registra en consola).
 */
async function send({ to, subject, html }) {
  if (env.isTest) return { skipped: true };
  if (!resend) {
    console.warn(`[mail] RESEND_API_KEY no configurada. Correo a ${to} omitido: "${subject}"`);
    return { skipped: true };
  }

  const { data, error } = await resend.emails.send({ from: env.mail.from, to, subject, html });
  if (error) {
    console.error(`[mail] Error enviando a ${to}:`, error.message);
    throw new Error(error.message);
  }
  console.log(`[mail] Enviado a ${to} (${data.id}): ${subject}`);
  return data;
}

// Envío "fire and forget": un fallo del proveedor no debe romper la petición del usuario.
function sendSafe(message) {
  return send(message).catch(() => null);
}

export const mailService = {
  send,
  sendSafe,

  sendVerificationEmail(user, token) {
    const url = `${env.clientUrl}/verify-email?token=${token}`;
    return sendSafe({ to: user.email, ...templates.verifyEmail({ name: user.name, url }) });
  },

  sendPasswordResetEmail(user, token) {
    const url = `${env.clientUrl}/reset-password?token=${token}`;
    return sendSafe({ to: user.email, ...templates.resetPassword({ name: user.name, url }) });
  },

  sendPasswordChangedEmail(user) {
    return sendSafe({ to: user.email, ...templates.passwordChanged({ name: user.name }) });
  },
};
