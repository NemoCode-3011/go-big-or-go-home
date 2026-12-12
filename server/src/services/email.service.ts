import nodemailer from "nodemailer";
import { env } from "../config/env";
import { formatMoney } from "../utils/money";
import type { OrderSummary } from "../models/order.model";

// Dev: Mailpit catches everything (localhost:8025).
// Production: Brevo's HTTP API, because Render's free plan blocks SMTP ports.
const transporter = nodemailer.createTransport({
  host: env.smtp.host,
  port: env.smtp.port,
  secure: env.smtp.port === 465,
  auth: env.smtp.user
    ? { user: env.smtp.user, pass: env.smtp.pass }
    : undefined,
});

function brevoSender() {
  const match = env.mailFrom.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  if (!match) return { email: env.mailFrom.trim() };

  const name = match[1].replace(/^["']|["']$/g, "").trim();
  return name ? { email: match[2].trim(), name } : { email: match[2].trim() };
}

async function sendEmail(to: string, subject: string, text: string) {
  if (env.isProduction && !env.brevoApiKey) {
    throw new Error("BREVO_API_KEY is required to send email in production");
  }

  if (env.brevoApiKey) {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": env.brevoApiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: brevoSender(),
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
    });

    if (!response.ok) {
      // Brevo says what went wrong in the body, so keep it for the Render logs
      throw new Error(
        `Brevo email API returned ${response.status}: ${await response.text()}`,
      );
    }
    return;
  }

  await transporter.sendMail({ from: env.mailFrom, to, subject, text });
}

export function sendVerificationEmail(
  to: string,
  firstName: string,
  token: string,
) {
  const link = `${env.appUrl}/verify-email?token=${token}`;
  return sendEmail(
    to,
    "Verify your email",
    `Hi ${firstName},\n\nConfirm your email address by opening this link:\n${link}\n\nThe link expires in 24 hours.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendPasswordResetEmail(
  to: string,
  firstName: string,
  token: string,
) {
  const link = `${env.appUrl}/reset-password?token=${token}`;
  return sendEmail(
    to,
    "Reset your password",
    `Hi ${firstName},\n\nReset your password with this link:\n${link}\n\nThe link expires in 1 hour. If you didn't ask for this, ignore this email.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendOrderConfirmationEmail(order: OrderSummary) {
  const money = (minor: number) => formatMoney(minor, order.currency);
  const lines = order.items
    .map(
      (i) =>
        `- ${i.productName}${i.variantName ? ` (${i.variantName})` : ""} x${i.quantity}: ${money(i.lineTotal)}`,
    )
    .join("\n");

  return sendEmail(
    order.email,
    `Order confirmed: ${order.reference}`,
    `Hi ${order.customerName},\n\nThanks for your order! We've received your payment.\n\n` +
      `Order: ${order.reference}\n\n${lines}\n\n` +
      `Subtotal: ${money(order.subtotal)}\nDelivery (${order.deliveryZone}): ${money(order.deliveryFee)}\n` +
      (order.discount > 0 ? `Discount: -${money(order.discount)}\n` : "") +
      `Total paid: ${money(order.total)}\n\n` +
      `We'll email you again when it ships.\n\nGO BIG OR GO HOME (portfolio demo: no real goods are shipped)`,
  );
}
const ROLE_NAMES: Record<string, string> = {
  owner: "Owner",
  manager: "Manager",
  support: "Support",
};

export function sendStaffInviteEmail(
  to: string,
  role: string,
  inviterName: string,
  token: string,
) {
  const link = `${env.appUrl}/admin/invite?token=${token}`;
  return sendEmail(
    to,
    `You've been invited to the GO BIG OR GO HOME admin`,
    `Hi,\n\n${inviterName} has invited you to join the store's admin as ${ROLE_NAMES[role] ?? role}.\n\n` +
      `Accept the invite here (sign up or sign in with this email address):\n${link}\n\n` +
      `The link expires in 7 days. If you weren't expecting this, you can ignore it.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendStaffAccessEmail(
  to: string,
  firstName: string,
  role: string,
) {
  return sendEmail(
    to,
    `You now have ${ROLE_NAMES[role] ?? role} access`,
    `Hi ${firstName},\n\nYou've been given ${ROLE_NAMES[role] ?? role} access to the store admin.\n` +
      `Sign in and go to ${env.appUrl}/admin to get started.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendOrderShippedEmail(
  to: string,
  name: string,
  reference: string,
  courier: string,
  tracking: string,
) {
  return sendEmail(
    to,
    `Your order ${reference} is on its way`,
    `Hi ${name},\n\nGood news: your order ${reference} has shipped.\n\n` +
      `Courier: ${courier}\nTracking number: ${tracking}\n\n` +
      `You can see your order any time at ${env.appUrl}/account/orders/${reference}\n\nGO BIG OR GO HOME (portfolio demo: no real goods are shipped)`,
  );
}

export function sendOrderDeliveredEmail(
  to: string,
  name: string,
  reference: string,
) {
  return sendEmail(
    to,
    `Delivered: ${reference}`,
    `Hi ${name},\n\nYour order ${reference} has been delivered. Enjoy!\n\n` +
      `If something's wrong, you have 7 days to report a problem or request a return from your order page:\n` +
      `${env.appUrl}/account/orders/${reference}\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendOrderCancelledEmail(
  to: string,
  name: string,
  reference: string,
  amount: string,
) {
  return sendEmail(
    to,
    `Order cancelled: ${reference}`,
    `Hi ${name},\n\nYour order ${reference} has been cancelled.\n\n` +
      `We'll refund ${amount} to your original payment method. Refunds usually show up within 5 to 10 working days.\n\n` +
      `Sorry about this. If you have any questions, just reply to this email.\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

export function sendProblemReplyEmail(
  to: string,
  name: string,
  reference: string,
  body: string,
) {
  return sendEmail(
    to,
    `Re: your order ${reference}`,
    `Hi ${name},\n\nWe've replied about your order ${reference}:\n\n"${body}"\n\n` +
      `To reply, open the order (sign in, or use Track an order with your reference and email):\n${env.appUrl}/order-lookup\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}

const RETURN_EMAILS = {
  approved: (address: string) => ({
    subject: "Your return is approved",
    body: `Please send the item(s) back to:\n\n${address}\n\nPut your order reference on the parcel. When it arrives we'll check it, then let you know the outcome.`,
  }),
  rejected: () => ({
    subject: "About your return request",
    body: "We're not able to accept this return.",
  }),
  received: () => ({
    subject: "We've got your return",
    body: "Your return has arrived. We're checking it now and will email you the outcome.",
  }),
  refunded: () => ({
    subject: "Your refund is on its way",
    body: "We've checked your return and refunded you. It usually shows up within 5 to 10 working days.",
  }),
  declined: () => ({
    subject: "About your returned item",
    body: "We've checked the item you sent back and can't accept the return. We'll send it back to you, and the delivery fee for that is at your cost. Details are below.",
  }),
};

export function sendReturnEmail(
  to: string,
  name: string,
  reference: string,
  kind: keyof typeof RETURN_EMAILS,
  note: string | null,
) {
  const { subject, body } = RETURN_EMAILS[kind](env.returnAddress);
  return sendEmail(
    to,
    `${subject} (${reference})`,
    `Hi ${name},\n\n${body}\n\n${note ? `A note from us: ${note}\n\n` : ""}` +
      `You can see your return on your order page (sign in, or use Track an order):\n${env.appUrl}/order-lookup\n\nGO BIG OR GO HOME (portfolio demo)`,
  );
}
