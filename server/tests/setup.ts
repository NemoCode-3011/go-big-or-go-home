// Tests must never touch your real data, so these are forced, not defaults:
// the database and Redis always point at test copies, whatever your .env says.
// CI passes TEST_DATABASE_URL and TEST_REDIS_URL; locally the Docker Compose ports are used.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5434/gbgh_test';
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? 'redis://localhost:6380/15'; // database 15, away from dev keys

// Fake secrets and addresses: nothing in the tests talks to Paystack, Brevo, R2 or Gemini
process.env.APP_URL = 'http://localhost:5173';
process.env.MAIL_FROM = 'GO BIG OR GO HOME <test@example.com>';
process.env.BREVO_API_KEY = '';
process.env.JOB_SECRET = 'test-job-secret';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_not_a_real_key';
process.env.ORDER_TOKEN_SECRET = 'test-order-token-secret';
process.env.R2_ENDPOINT = 'http://localhost:9000';
process.env.R2_ACCESS_KEY_ID = 'test';
process.env.R2_SECRET_ACCESS_KEY = 'test';
process.env.R2_BUCKET = 'test';
process.env.R2_PUBLIC_URL = 'http://localhost:9000/test';
process.env.GEMINI_API_KEY = 'test-gemini-key'; // the Gemini call itself is mocked
