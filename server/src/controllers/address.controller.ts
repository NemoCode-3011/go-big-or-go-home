import type { Request, Response } from "express";
import {
  createAddress,
  deleteAddress,
  listAddresses,
  MAX_ADDRESSES,
  setDefaultAddress,
  updateAddress,
} from "../models/address.model";
import type { AddressInput } from "../validators/account.validator";

const notFound = (res: Response) =>
  res
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "Address not found" } });

// URL ids arrive as text; turn them into a positive whole number or null
function idParam(req: Request): number | null {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function getAddresses(req: Request, res: Response) {
  res.json({ data: await listAddresses(req.user!.id) });
}

export async function addAddress(req: Request, res: Response) {
  const address = await createAddress(req.user!.id, req.body as AddressInput);
  if (!address) {
    res.status(400).json({
      error: {
        code: "ADDRESS_LIMIT",
        message: `You can save up to ${MAX_ADDRESSES} addresses. Delete one to add another.`,
      },
    });
    return;
  }
  res.status(201).json({ data: address });
}

export async function editAddress(req: Request, res: Response) {
  const id = idParam(req);
  const address = id
    ? await updateAddress(req.user!.id, id, req.body as AddressInput)
    : null;
  if (!address) return notFound(res);
  res.json({ data: address });
}

export async function makeDefaultAddress(req: Request, res: Response) {
  const id = idParam(req);
  if (!id || !(await setDefaultAddress(req.user!.id, id))) return notFound(res);
  res.json({ data: { ok: true } });
}

export async function removeAddress(req: Request, res: Response) {
  const id = idParam(req);
  if (!id || !(await deleteAddress(req.user!.id, id))) return notFound(res);
  res.status(204).end();
}
