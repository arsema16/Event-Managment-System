import nodemailer from "nodemailer";

// Uses Gmail SMTP — set EMAIL_USER and EMAIL_PASS in .env
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendEmail = async (to: string, subject: string, html: string) => {
  try {
    console.log(`[EMAIL] Attempting to send to ${to} | Subject: ${subject}`);
    console.log(`[EMAIL] EMAIL_USER=${process.env.EMAIL_USER} | EMAIL_PASS set=${!!process.env.EMAIL_PASS}`);
    await transporter.sendMail({
      from: `"EventFlow" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
    console.log(`[EMAIL] ✓ Sent successfully to ${to}`);
    return true;
  } catch (err) {
    console.error(`[EMAIL] ✗ Failed to send to ${to}:`, err);
    return false;
  }
};

export const eventPromoTemplate = (eventTitle: string, eventDate: string, location: string, discountCode?: string) => `
<div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;background:#0b0f19;color:#fff;border-radius:16px;overflow:hidden">
  <div style="background:linear-gradient(135deg,#7c3aed,#db2777);padding:32px;text-align:center">
    <h1 style="margin:0;font-size:28px">📅 EventFlow</h1>
    <p style="margin:8px 0 0;opacity:0.85">You're invited to an amazing event!</p>
  </div>
  <div style="padding:32px">
    <h2 style="color:#a78bfa;margin:0 0 16px">${eventTitle}</h2>
    <p style="color:rgba(255,255,255,0.7)">🗓 ${eventDate}</p>
    <p style="color:rgba(255,255,255,0.7)">📍 ${location}</p>
    ${discountCode ? `<div style="background:rgba(124,58,237,0.2);border:1px solid rgba(124,58,237,0.4);border-radius:10px;padding:16px;margin:20px 0;text-align:center"><p style="margin:0 0 8px;color:rgba(255,255,255,0.6)">Use discount code:</p><h3 style="margin:0;color:#a78bfa;font-size:24px;letter-spacing:2px">${discountCode}</h3></div>` : ""}
    <a href="http://localhost:5173" style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff;padding:14px 28px;border-radius:10px;text-decoration:none;font-weight:700;margin-top:16px">View Event →</a>
  </div>
  <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.08);color:rgba(255,255,255,0.3);font-size:12px;text-align:center">
    © 2026 EventFlow. You received this because you registered on EventFlow.
  </div>
</div>
`;

export const ticketConfirmTemplate = (name: string, eventTitle: string, ticketCode: string, ticketType: string) => `
<div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;background:#0b0f19;color:#fff;border-radius:16px;overflow:hidden">
  <div style="background:linear-gradient(135deg,#7c3aed,#db2777);padding:32px;text-align:center">
    <h1 style="margin:0;font-size:28px">🎟️ Booking Confirmed!</h1>
  </div>
  <div style="padding:32px">
    <p style="color:rgba(255,255,255,0.7)">Hi <strong style="color:#fff">${name}</strong>,</p>
    <p style="color:rgba(255,255,255,0.7)">Your ticket for <strong style="color:#a78bfa">${eventTitle}</strong> has been confirmed.</p>
    <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:20px;margin:20px 0">
      <p style="margin:0 0 8px;color:rgba(255,255,255,0.5)">Ticket Type: <strong style="color:#fff">${ticketType}</strong></p>
      <p style="margin:0;color:rgba(255,255,255,0.5)">Ticket Code: <strong style="color:#a78bfa;font-size:18px;letter-spacing:1px">${ticketCode.slice(0,12).toUpperCase()}</strong></p>
    </div>
    <p style="color:rgba(255,255,255,0.5);font-size:13px">Show this code at the venue for check-in.</p>
  </div>
</div>
`;

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const sendTicketConfirmEmail = async (userId: string, eventTitle: string, ticketCode: string, ticketType: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  const html = ticketConfirmTemplate(user.name, eventTitle, ticketCode, ticketType);
  await sendEmail(user.email, `🎟️ Booking Confirmed: ${eventTitle}`, html);
};
