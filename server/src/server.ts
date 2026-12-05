import express from "express";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { pool } from "./database/db";
import { csrf } from "./middleware/csrf";
import { loadUser } from "./middleware/auth";
import { errorHandler, notFound } from "./middleware/errorHandler";
import accountRoutes from "./routes/account.routes";
import authRoutes from "./routes/auth.routes";
import cartRoutes from "./routes/cart.routes";
import categoryRoutes from "./routes/category.routes";
import currencyRoutes from "./routes/currency.routes";
import productRoutes from "./routes/product.routes";
import checkoutRoutes from './routes/checkout.routes';

const app = express();

app.set("trust proxy", 1);

app.use(express.json());
app.use(cookieParser());
app.use(csrf);
app.use(loadUser);

app.get("/api/health", async (_req, res) => {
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
app.use("/api/v1/currencies", currencyRoutes);
app.use('/api/v1/checkout', checkoutRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port}`);
});
