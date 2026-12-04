import { Router } from "express";
import {
  forgotPassword,
  login,
  logout,
  me,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
} from "../validators/auth.validator";

const router = Router();
const ip = (req: { ip?: string }) => req.ip ?? "unknown";

router.get("/me", me);

router.post("/register",rateLimit({ name: "register", limit: 5, windowSeconds: 3600, key: ip }),validate(registerSchema), register,);

router.post("/login",validate(loginSchema),rateLimit({name: "login",limit: 5,windowSeconds: 900, key: (req) => `${ip(req)}:${req.body.email}`,}),login,);

router.post("/logout", logout);
router.post("/verify-email", validate(tokenSchema), verifyEmail);

router.post(
  "/resend-verification",
  requireAuth,
  rateLimit({
    name: "resend",
    limit: 3,
    windowSeconds: 3600,
    key: (req) => String(req.user!.id),
  }),
  resendVerification,
);

router.post(
  "/forgot-password",
  validate(emailSchema),
  rateLimit({
    name: "forgot",
    limit: 3,
    windowSeconds: 3600,
    key: (req) => req.body.email,
  }),
  forgotPassword,
);

router.post("/reset-password", validate(resetPasswordSchema), resetPassword);

export default router;
