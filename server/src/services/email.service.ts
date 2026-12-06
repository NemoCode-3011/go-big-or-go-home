import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { formatMoney } from '../utils/money';
import type { OrderSummary } from '../models/order.model';

// Dev: Mailpit catches everything (localhost:8025). Production: Resend's SMTP settings in .env.
const transporter = nodemailer.createTransport({
  host: env.smtp.host,
  port: env.smtp.port,
  secure: env.smtp.port === 465,
  auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
});

async function sendEmail(to: string, subject: string, text: string) {
  await transporter.sendMail({ from: env.mailFrom, to, subject, text });
}

export function sendVerificationEmail(to: string, firstName: string, token: string) {
  const link = `${env.appUrl}/verify-email?token=${token}`;
  return sendEmail(
    to,
    'Verify your email',
    `Hi ${firstName},\n\nConfirm your email address by opening this link:\n${link}\n\nThe link expires in 24 hours.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendPasswordResetEmail(to: string, firstName: string, token: string) {
  const link = `${env.appUrl}/reset-password?token=${token}`;
  return sendEmail(
    to,
    'Reset your password',
    `Hi ${firstName},\n\nReset your password with this link:\n${link}\n\nThe link expires in 1 hour. If you didn't ask for this, ignore this email.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendOrderConfirmationEmail(order: OrderSummary) {
  const money = (minor: number) => formatMoney(minor, order.currency);
  const lines = order.items
    .map((i) => `- ${i.productName}${i.variantName ? ` (${i.variantName})` : ''} x${i.quantity}: ${money(i.lineTotal)}`)
    .join('\n');

  return sendEmail(
    order.email,
    `Order confirmed: ${order.reference}`,
    `Hi ${order.customerName},\n\nThanks for your order! We've received your payment.\n\n` +
      `Order: ${order.reference}\n\n${lines}\n\n` +
      `Subtotal: ${money(order.subtotal)}\nDelivery (${order.deliveryZone}): ${money(order.deliveryFee)}\n` +
      (order.discount > 0 ? `Discount: -${money(order.discount)}\n` : '') +
      `Total paid: ${money(order.total)}\n\n` +
      `We'll email you again when it ships.\n\nGO BIG OR GO HOME (portfolio demo: no real goods are shipped)`,
  );
}
const ROLE_NAMES: Record<string, string> = { owner: 'Owner', manager: 'Manager', support: 'Support' };

export function sendStaffInviteEmail(to: string, role: string, inviterName: string, token: string) {
  const link = `${env.appUrl}/admin/invite?token=${token}`;
  return sendEmail(
    to,
    `You've been invited to the GO BIG OR GO HOME admin`,
    `Hi,\n\n${inviterName} has invited you to join the store's admin as ${ROLE_NAMES[role] ?? role}.\n\n` +
      `Accept the invite here (sign up or sign in with this email address):\n${link}\n\n` +
      `The link expires in 7 days. If you weren't expecting this, you can ignore it.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendStaffAccessEmail(to: string, firstName: string, role: string) {
  return sendEmail(
    to,
    `You now have ${ROLE_NAMES[role] ?? role} access`,
    `Hi ${firstName},\n\nYou've been given ${ROLE_NAMES[role] ?? role} access to the store admin.\n` +
      `Sign in and go to ${env.appUrl}/admin to get started.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}