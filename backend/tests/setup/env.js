// Variables de entorno para pruebas: se cargan antes de importar cualquier módulo de la aplicación.
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_1234567890';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_1234567890';
process.env.TICKET_SECRET = 'test_ticket_secret_1234567890';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.CRON_ENABLED = 'false';
// Sin credenciales: el correo y R2 nunca se contactan en las pruebas.
delete process.env.RESEND_API_KEY;
delete process.env.R2_ACCOUNT_ID;
delete process.env.R2_ACCESS_KEY_ID;
delete process.env.R2_SECRET_ACCESS_KEY;
process.env.REPORTS_WORKER_URL = '';
process.env.REPORTS_WORKER_TOKEN = '';
// Cada archivo de prueba usa su propia base dentro del mismo servidor (ver helpers/db.js).
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/eventhub_test';
