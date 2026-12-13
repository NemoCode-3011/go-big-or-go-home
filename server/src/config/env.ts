import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required("DATABASE_URL"),
  redisUrl: required("REDIS_URL"),
  appUrl: required("APP_URL"), // used to build links in emails
  smtp: {
    // Only used locally (Mailpit). Production sends through Brevo's API instead.
    host: process.env.SMTP_HOST ?? "localhost",
    port: Number(process.env.SMTP_PORT ?? 1025),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
  },
  mailFrom: required("MAIL_FROM"), // e.g. GO BIG OR GO HOME <you@example.com>
  brevoApiKey: process.env.BREVO_API_KEY ?? "", // set in production; empty locally = use Mailpit
  jobSecret: required("JOB_SECRET"),
  paystackSecretKey: required("PAYSTACK_SECRET_KEY"),
  orderTokenSecret: required("ORDER_TOKEN_SECRET"),
  // Where customers send returns. Shown in the "return approved" email.
  returnAddress: process.env.RETURN_ADDRESS ?? "We'll email you the returns address separately.",
  // How many proxies sit in front of the app: 1 locally, 2 on Render behind Vercel's /api forwarding
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 1),
  // AI setup suggestions. No key = the feature is switched off, the builder still works.
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? "",
    model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
    dailyLimit: Number(process.env.AI_DAILY_LIMIT ?? 200), // for the whole store, keeps us in the free tier
  },
};