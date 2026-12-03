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

// Arma y envía un correo sin permitir que un error (de plantilla o del proveedor) afecte al flujo principal.
function sendBuilt(to, build) {
  try {
    return sendSafe({ to, ...build() });
  } catch (err) {
    console.error('[mail] No se pudo construir el correo:', err.message);
    return Promise.resolve(null);
  }
}

const plain = (doc) => (doc?.toObject ? doc.toObject() : doc);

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

  // Confirmación de reservación con detalles del evento y códigos de las entradas digitales.
  sendReservationConfirmation(user, event, reservation, tickets = []) {
    return sendBuilt(user.email, () =>
      templates.reservationConfirmed({
        name: user.name,
        event: plain(event),
        reservation: plain(reservation),
        tickets: tickets.map(plain),
        url: `${env.clientUrl}/my-reservations`,
      })
    );
  },

  // Confirmación de cancelación de una reservación.
  sendReservationCancelled(user, event, reservation, { cancelledByAdmin = false } = {}) {
    return sendBuilt(user.email, () =>
      templates.reservationCancelled({
        name: user.name,
        event: plain(event),
        reservation: plain(reservation),
        cancelledByAdmin,
        url: `${env.clientUrl}/events`,
      })
    );
  },

  // Recordatorio para asistentes con reservación activa en un evento próximo.
  sendEventReminder(user, event, reservation) {
    return sendBuilt(user.email, () =>
      templates.eventReminder({
        name: user.name,
        event: plain(event),
        reservation: plain(reservation),
        url: `${env.clientUrl}/my-reservations`,
      })
    );
  },

  // Aviso al organizador de que se generó un reporte (lo usa el cron job diario).
  sendReportGenerated(organizer, event, report, metrics) {
    return sendBuilt(organizer.email, () =>
      templates.reportGenerated({
        name: organizer.name,
        event: plain(event),
        report: plain(report),
        metrics,
        url: `${env.clientUrl}/organizer/dashboard`,
      })
    );
  },
};
