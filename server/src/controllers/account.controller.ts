import type { Request, Response } from "express";
import * as argon2 from "argon2";
import {
  deleteUser,
  findPasswordHash,
  updatePassword,
  updateProfile,
} from "../models/user.model";
import { deleteOtherSessions } from "../models/session.model";
import { clearSessionCookie } from "../services/session.service";
import type { ProfileInput } from "../validators/account.validator";
import { hashPassword } from "../utils/password";

export async function saveProfile(req: Request, res: Response) {
  const user = await updateProfile(req.user!.id, req.body as ProfileInput);
  res.json({ data: user });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  const hash = await findPasswordHash(req.user!.id);

  if (!hash || !(await argon2.verify(hash, currentPassword))) {
    res
      .status(400)
      .json({
        error: {
          code: "WRONG_PASSWORD",
          message: "Your current password is incorrect.",
        },
      });
    return;
  }
  if (await argon2.verify(hash, newPassword)) {
    res
      .status(400)
      .json({
        error: {
          code: "SAME_PASSWORD",
          message:
            "Choose a new password that’s different from your current one.",
        },
      });
    return;
  }

  await updatePassword(req.user!.id, await hashPassword(newPassword));
  await deleteOtherSessions(req.user!.id, req.sessionId!); // other devices are signed out, this one stays
  res.json({ data: { changed: true } });
}


export async function deleteAccount(req: Request, res: Response) {
  const hash = await findPasswordHash(req.user!.id);
  if (!hash || !(await argon2.verify(hash, req.body.password))) {
    res
      .status(400)
      .json({
        error: {
          code: "WRONG_PASSWORD",
          message: "That password is incorrect.",
        },
      });
    return;
  }
  await deleteUser(req.user!.id);
  clearSessionCookie(res);
  res.status(204).end();
}
