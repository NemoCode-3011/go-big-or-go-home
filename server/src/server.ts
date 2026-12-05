import express from "express";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { pool } from "./database/db";
import { csrf } from "./middleware/csrf";
import { loadUser } from "./middleware/auth";
import { errorHandler, notFound } from "./middleware/errorHandler";
import authRoutes from "./routes/auth.routes";
import cartRoutes from "./routes/cart.routes";
import categoryRoutes from "./routes/category.routes";
import productRoutes from "./routes/product.routes";
import accountRoutes from './routes/account.routes';
import currencyRoutes from './routes/currency.routes';

const app = express();

// Trust the first proxy (Vercel/Render) so req.ip is the real visitor's IP
app.set("trust proxy", 1);

app.use(express.json());
app.use(cookieParser()); // fills req.cookies
app.use(csrf); // must run before any route that changes data
app.use(loadUser); // attaches req.user when logged in

app.get("/api/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok" });
});

// Hands the browser a CSRF cookie (the csrf middleware sets it)
app.get("/api/v1/csrf", (_req, res) => {
  res.json({ data: { ok: true } });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use('/api/v1/account', accountRoutes);
app.use('/api/v1/currencies', currencyRoutes);
app.use(notFound);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port}`);
});
