import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";
import { sendEmail, messageTemplate, contactNoticeTemplate, isEmailConfigured } from "../notifications";

// Public contact form: the message is stored, then support and the sender are e-mailed when e-mail is configured.
export const submitContact = async (req: Request, res: Response) => {
  try {
    const { name, email, topic, message } = req.body || {};
    if (!name || !email || !message) return res.status(400).json({ error: "Name, email and message are required" });
    if (!/^\S+@\S+\.\S+$/.test(String(email))) return res.status(400).json({ error: "Enter a valid email address" });
    const subject = String(topic || "General");
    const row = await prisma.contactMessage.create({ data: { name: String(name), email: String(email), topic: subject, message: String(message) } });
    let emailed = false;
    if (isEmailConfigured()) {
      const support = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER || process.env.SMTP_USER || "";
      const [toSupport, toSender] = await Promise.all([
        support ? sendEmail(support, `[MELA contact] ${subject}`, contactNoticeTemplate(String(name), String(email), subject, String(message))) : Promise.resolve({ ok: false, error: undefined }),
        sendEmail(String(email), "We received your message", messageTemplate("We received your message", String(name), "Thanks for contacting MELA. Our support team will reply within one business day (Addis Ababa time).")),
      ]);
      emailed = !!(toSupport.ok || toSender.ok);
      if (!toSupport.ok) console.error(`[contact] support notification failed: ${toSupport.error ?? "no support inbox"}`);
    }
    res.json({ message: "Message received", id: row.id, emailed });
  } catch { res.status(500).json({ error: "Failed to send message" }); }
};
