import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "../../shared/prisma";
import { currentUser } from "../../shared/http";
import { sendEmail, verifyEmailTemplate, otpTemplate, passwordResetTemplate, appUrl, isEmailConfigured } from "../notifications";
import { SECRET, normalizeRole } from "./middleware";

const FRONTEND = appUrl();

const publicUser = (u: any) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: normalizeRole(u.role),
  avatarUrl: u.avatarUrl, city: u.city, emailVerified: u.emailVerified,
  orgName: u.orgName, kycStatus: u.kycStatus, status: u.status,
});

const signToken = (u: { id: string; role: string }) =>
  jwt.sign({ userId: u.id, role: normalizeRole(u.role) }, SECRET, { expiresIn: "7d" });

const sendVerification = async (user: { name: string; email: string }, token: string) => {
  const link = `${FRONTEND}/verify-email?token=${token}`;
  if (!isEmailConfigured()) console.log(`[AUTH] E-mail not configured; verification link for ${user.email}: ${link}`);
  return sendEmail(user.email, "Verify your MELA e-mail", verifyEmailTemplate(user.name, link));
};

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password, phone, role, orgName } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "Name, email and password are required" });
    if (String(password).length < 8) return res.status(400).json({ error: "Password must be at least 8 characters" });

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: "Email already in use" });

    const chosen = role === "organizer" ? "organizer" : "attendee"; // admins cannot self-register
    const verifyToken = crypto.randomBytes(24).toString("hex");
    const user = await prisma.user.create({
      data: {
        name, email, phone: phone || null, password: await bcrypt.hash(password, 10),
        role: chosen, verifyToken,
        ...(chosen === "organizer" ? { orgName: orgName || name, kycStatus: "pending" } : {}),
      },
    });
    sendVerification(user, verifyToken).catch(() => {});
    res.json({ message: "Account created", userId: user.id, token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Registration failed" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(400).json({ error: "No account found with that email" });
    if (user.status === "suspended") return res.status(403).json({ error: "This account has been suspended" });
    if (!(await bcrypt.compare(password, user.password))) return res.status(400).json({ error: "Incorrect password" });
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch {
    res.status(500).json({ error: "Login failed" });
  }
};

export const me = async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: currentUser(req).userId } });
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json(publicUser(user));
};

export const verifyEmail = async (req: Request, res: Response) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: "Token required" });
  const user = await prisma.user.findFirst({ where: { verifyToken: String(token) } });
  if (!user) return res.status(400).json({ error: "Invalid or expired verification link" });
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true, verifyToken: null } });
  res.json({ message: "Email verified" });
};

export const resendVerification = async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: currentUser(req).userId } });
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.emailVerified) return res.json({ message: "Already verified" });
  const verifyToken = crypto.randomBytes(24).toString("hex");
  await prisma.user.update({ where: { id: user.id }, data: { verifyToken } });
  const r = await sendVerification(user, verifyToken);
  if (!r.ok) return res.status(502).json({ error: `Could not send the verification e-mail: ${r.error}` });
  res.json({ message: "Verification email sent" });
};

export const forgotPassword = async (req: Request, res: Response) => {
  const { email } = req.body;
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  if (user) {
    const resetToken = crypto.randomBytes(24).toString("hex");
    await prisma.user.update({ where: { id: user.id }, data: { resetToken, resetTokenExpires: new Date(Date.now() + 3600_000) } });
    const link = `${FRONTEND}/reset-password?token=${resetToken}`;
    if (!isEmailConfigured()) console.log(`[AUTH] E-mail not configured; password reset link for ${email}: ${link}`);
    sendEmail(email, "Reset your MELA password", passwordResetTemplate(link)).catch(() => {});
  }
  // Same response either way so emails can't be probed.
  res.json({ message: "If that email exists, a reset link has been sent" });
};

export const resetPassword = async (req: Request, res: Response) => {
  const { token, password } = req.body;
  if (!token || !password || String(password).length < 8) return res.status(400).json({ error: "Valid token and a password of 8+ characters are required" });
  const user = await prisma.user.findFirst({ where: { resetToken: String(token), resetTokenExpires: { gt: new Date() } } });
  if (!user) return res.status(400).json({ error: "Invalid or expired reset link" });
  await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(password, 10), resetToken: null, resetTokenExpires: null } });
  res.json({ message: "Password updated" });
};

// The 6-digit code is an alternative to the e-mailed link. It reuses verifyToken, and resetTokenExpires holds its expiry.
export const sendEmailOtp = async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: currentUser(req).userId } });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.emailVerified) return res.json({ message: "Already verified", verified: true });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
    await prisma.user.update({ where: { id: user.id }, data: { verifyToken: code, resetTokenExpires: new Date(Date.now() + 10 * 60000) } });
    if (!isEmailConfigured()) console.log(`[AUTH] E-mail not configured; verification code for ${user.email}: ${code}`);
    const r = await sendEmail(user.email, "Your MELA verification code", otpTemplate(user.name, code));
    if (!r.ok) return res.status(502).json({ error: `Could not send the code: ${r.error}` });
    res.json({ message: "Verification code sent" });
  } catch { res.status(500).json({ error: "Could not send verification code" }); }
};

export const verifyEmailOtp = async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code || "").trim();
    const user = await prisma.user.findUnique({ where: { id: currentUser(req).userId } });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.emailVerified) return res.json({ message: "Email verified" });
    if (!/^\d{6}$/.test(code) || user.verifyToken !== code) return res.status(400).json({ error: "Invalid verification code", code: "invalid" });
    if (!user.resetTokenExpires || user.resetTokenExpires.getTime() < Date.now()) return res.status(400).json({ error: "This code has expired. Request a new one.", code: "expired" });
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true, verifyToken: null, resetTokenExpires: null } });
    res.json({ message: "Email verified" });
  } catch { res.status(500).json({ error: "Verification failed" }); }
};
