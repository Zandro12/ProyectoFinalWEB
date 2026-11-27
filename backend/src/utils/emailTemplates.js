// Plantillas HTML de correo. Estilos en línea para compatibilidad con clientes de email.

const escape = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function layout(title, content) {
  return `<!DOCTYPE html>
<html lang="es"><body style="margin:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden">
      <tr><td style="background:#4f46e5;padding:20px 28px;color:#fff;font-size:22px;font-weight:bold">EventHub</td></tr>
      <tr><td style="padding:28px">
        <h1 style="font-size:20px;margin:0 0 16px">${escape(title)}</h1>
        ${content}
      </td></tr>
      <tr><td style="padding:16px 28px;background:#f9fafb;color:#6b7280;font-size:12px">
        Recibiste este correo porque tienes una cuenta en EventHub.
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

export function button(url, label) {
  return `<p style="margin:24px 0"><a href="${escape(url)}" style="background:#4f46e5;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${escape(label)}</a></p>
<p style="font-size:12px;color:#6b7280">Si el botón no funciona, copia este enlace:<br>${escape(url)}</p>`;
}

export const templates = {
  verifyEmail: ({ name, url }) => ({
    subject: 'Verifica tu correo en EventHub',
    html: layout(
      `¡Hola ${name}!`,
      `<p>Gracias por registrarte. Confirma tu correo para activar todas las funciones.</p>
       ${button(url, 'Verificar correo')}
       <p style="font-size:13px">El enlace vence en 24 horas.</p>`
    ),
  }),

  resetPassword: ({ name, url }) => ({
    subject: 'Restablece tu contraseña de EventHub',
    html: layout(
      `Hola ${name}`,
      `<p>Recibimos una solicitud para restablecer tu contraseña.</p>
       ${button(url, 'Restablecer contraseña')}
       <p style="font-size:13px">El enlace vence en 1 hora y solo puede usarse una vez. Si no lo solicitaste, ignora este correo.</p>`
    ),
  }),

  passwordChanged: ({ name }) => ({
    subject: 'Tu contraseña fue cambiada',
    html: layout(
      `Hola ${name}`,
      `<p>Tu contraseña de EventHub se cambió correctamente y se cerraron todas tus sesiones.</p>
       <p>Si no fuiste tú, contacta al administrador de inmediato.</p>`
    ),
  }),
};

export { escape };
