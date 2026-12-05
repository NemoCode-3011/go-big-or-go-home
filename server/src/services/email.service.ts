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