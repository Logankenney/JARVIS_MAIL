// Jarvis Mail · command-line start: `npm start`, the Docker image and jarvismain all run this.
import { createApp } from './server.js';

const TOKEN = process.env.JARVIS_MAIL_TOKEN || '';
const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
if (!TOKEN && !['127.0.0.1', 'localhost', '::1'].includes(host)) {
  console.error('Refusing to start: set JARVIS_MAIL_TOKEN (32+ random characters) before serving beyond this machine.');
  process.exit(1);
}
if (TOKEN && TOKEN.length < 32) { console.error('JARVIS_MAIL_TOKEN must be at least 32 characters.'); process.exit(1); }

const app = createApp();
await app.seed();
app.server.listen(port, host, () => console.log(`Jarvis Mail on http://${host}:${port}${TOKEN ? '' : '  (no JARVIS_MAIL_TOKEN set: open to this machine only)'}`));
