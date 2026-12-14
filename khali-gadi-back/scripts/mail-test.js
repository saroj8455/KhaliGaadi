// Sends one test email to MAIL_TEST_TO using the SMTP settings from the root .env.
import { env } from '../src/config/env.js';
import { sendMail, verifyMailTransport } from '../src/modules/mail/mail.service.js';
import { templates } from '../src/modules/mail/templates.js';

if (!env.MAIL_TEST_TO) {
  console.error('Set MAIL_TEST_TO in the root .env');
  process.exit(1);
}
await verifyMailTransport();
await sendMail({ to: env.MAIL_TEST_TO, ...templates.test() });
console.log('Test email sent.');
process.exit(0);
