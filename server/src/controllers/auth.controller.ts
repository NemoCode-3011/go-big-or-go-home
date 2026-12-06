import type { Request, Response } from "express";
import * as argon2 from "argon2";
import {
  createUser,
  findUserByEmail,
  findUserForLogin,
  findPasswordHash,
  markEmailVerified,
  updatePassword,
} from "../models/user.model";
import { deleteUserSessions } from "../models/session.model";
import {
  consumeAuthToken,
  createAuthToken,
  findValidAuthToken,
} from "../models/authToken.model";
import { endSession, startSession } from "../services/session.service";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../services/email.service";
import type { LoginInput, RegisterInput } from "../validators/auth.validator";


export const hashPassword = (password: string) => argon2.hash(password, { type: argon2.argon2id });

export async function register(req: Request, res: Response) {
  const { firstName, lastName, email, password } = req.body as RegisterInput;

  if (await findUserByEmail(email)) {
    res.status(409).json({
      error: {
        code: "EMAIL_TAKEN",
        message: "An account with this email already exists. Try signing in.",
      },
    });
    return;
  }

  const user = await createUser({
    firstName,
    lastName,
    email,
    passwordHash: await hashPassword(password),
  });

  const token = await createAuthToken(user.id, "email_verification", 24 * 60);
  // Don't make the user wait for (or fail because of) the email
  sendVerificationEmail(user.email, user.firstName, token).catch((err) =>
    console.error("Verification email failed:", err),
  );

  await startSession(req, res, user.id);
  res.status(201).json({ data: user });
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as LoginInput;
  const user = await findUserForLogin(email);
  const passwordOk = user
    ? await argon2.verify(user.passwordHash, password)
    : false;

  if (!user || !passwordOk) {
    res
      .status(401)
      .json({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Email or password is incorrect.",
        },
      });
    return;
  }
  if (user.status === "suspended") {
    res
      .status(403)
      .json({
        error: {
          code: "ACCOUNT_SUSPENDED",
          message: "This account is suspended.",
        },
      });
    return;
  }

  await startSession(req, res, user.id);
  const { passwordHash, status, ...safeUser } = user;
  res.json({ data: safeUser });
}

export async function logout(req: Request, res: Response) {
  await endSession(req, res);
  res.status(204).end();
}

export function me(req: Request, res: Response) {
  res.json({ data: req.user ?? null });
}

export async function verifyEmail(req: Request, res: Response) {
  const userId = await consumeAuthToken(req.body.token, "email_verification");
  if (!userId) {
    res
      .status(400)
      .json({
        error: {
          code: "INVALID_TOKEN",
          message: "This link is invalid or has expired.",
        },
      });
    return;
  }
  await markEmailVerified(userId);
  res.json({ data: { verified: true } });
}

export async function resendVerification(req: Request, res: Response) {
  const user = req.user!;
  if (!user.emailVerified) {
    const token = await createAuthToken(user.id, "email_verification", 24 * 60);
    await sendVerificationEmail(user.email, user.firstName, token);
  }
  res.json({ data: { sent: true } });
}

export async function forgotPassword(req: Request, res: Response) {
  const user = await findUserByEmail(req.body.email);
  if (user && user.status === "active") {
    const token = await createAuthToken(user.id, "password_reset", 60);
    sendPasswordResetEmail(user.email, user.firstName, token).catch((err) =>
      console.error("Reset email failed:", err),
    );
  }
  res.json({ data: { sent: true } });
}
// POST /api/v1/auth/reset-password
export async function resetPassword(req: Request, res: Response) {
  const { token, password } = req.body as { token: string; password: string };
  const invalid = () =>
    res
      .status(400)
      .json({
        error: {
          code: "INVALID_TOKEN",
          message: "This link is invalid or has expired.",
        },
      });

  // 1. Is the link valid? (checked, not used yet)
  const userId = await findValidAuthToken(token, "password_reset");
  if (!userId) return invalid();

  // 2. Is the new password the same as the current one?
  const currentHash = await findPasswordHash(userId);
  if (currentHash && (await argon2.verify(currentHash, password))) {
    res.status(400).json({
      error: {
        code: "SAME_PASSWORD",
        message:
          "Choose a new password that’s different from your current one.",
      },
    });
    return;
  }

  // 3. Now use the token. If two requests race, only one gets past this line.
  if (!(await consumeAuthToken(token, "password_reset"))) return invalid();

  await updatePassword(userId, await hashPassword(password));
  await deleteUserSessions(userId);
  res.json({ data: { reset: true } });
}
