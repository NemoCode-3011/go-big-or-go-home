import express from "express";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { pool } from "./database/db";
import { csrf } from "./middleware/csrf";
import { loadUser } from "./middleware/auth";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { paystackWebhook } from "./controllers/webhook.controller";
import accountRoutes from "./routes/account.routes";
import authRoutes from "./routes/auth.routes";
import cartRoutes from "./routes/cart.routes";
import wishlistRoutes from "./routes/wishlist.routes";
import reviewRoutes from "./routes/review.routes";
import builderRoutes from "./routes/builder.routes";
import categoryRoutes from "./routes/category.routes";
import checkoutRoutes from "./routes/checkout.routes";
import currencyRoutes from "./routes/currency.routes";
import internalRoutes from "./routes/internal.routes";
import orderRoutes from "./routes/order.routes";
import productRoutes from "./routes/product.routes";
import homeRoutes from './routes/home.routes';
import newsletterRoutes from './routes/newsletter.routes';
import adminRoutes from './routes/admin.routes';
import campaignRoutes from './routes/campaign.routes';
import collectionRoutes from './routes/collection.routes';

// Builds the API without starting it, so tests can call it directly.
// server.ts is what actually listens for requests.
export const app = express();

app.set("trust proxy", env.trustProxyHops);

// The webhook needs the raw bytes to check Paystack's signature, and it doesn't come
// from a browser, so CSRF doesn't apply. Same for the scheduler's internal route.
app.post(
  "/api/v1/webhooks/paystack",
  express.raw({ type: "application/json" }),
  paystackWebhook,
);
app.use("/internal", internalRoutes);

app.use(express.json());
app.use(cookieParser());
app.use(csrf);
app.use(loadUser);

app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok" });
});

app.get("/api/v1/csrf", (_req, res) => {
  res.json({ data: { ok: true } });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/account", accountRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/wishlist", wishlistRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/builder", builderRoutes);
app.use("/api/v1/currencies", currencyRoutes);
app.use("/api/v1/checkout", checkoutRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use('/api/v1/home', homeRoutes);
app.use('/api/v1/newsletter', newsletterRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/campaigns', campaignRoutes);
app.use('/api/v1/collections', collectionRoutes);

app.use(notFound);
app.use(errorHandler);
