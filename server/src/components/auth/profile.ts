import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../../shared/prisma";
import { currentUser, fail, handle } from "../../shared/http";

const uid = (req: Request) => currentUser(req).userId;

// Plain profile used by /api/user/profile.
export const getBasicProfile = async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: uid(req) },
      select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
};

export const updateBasicProfile = async (req: Request, res: Response) => {
  try {
    const { name, phone } = req.body;
    const user = await prisma.user.update({
      where: { id: uid(req) },
      data: { ...(name ? { name } : {}), ...(phone !== undefined ? { phone } : {}) },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });
    res.json(user);
  } catch {
    res.status(500).json({ error: "Failed to update profile" });
  }
};

// Attendee profile page

const attendeeProfile = (u: any) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone ?? "", city: u.city ?? "", avatarUrl: u.avatarUrl ?? null,
  role: u.role, prefs: { reminders: !!(u.prefEmail || u.prefSms), lowStock: !!u.prefPush },
});

export const getAttendeeProfile = async (req: Request, res: Response) => {
  try {
    const u = await prisma.user.findUnique({ where: { id: uid(req) } });
    if (!u) return res.status(404).json({ error: "User not found" });
    res.json(attendeeProfile(u));
  } catch (e) { fail(res, e, "Could not load profile"); }
};

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

export const updateAttendeeProfile = async (req: Request, res: Response) => {
  try {
    const { name, phone, city, avatarUrl, prefs } = req.body || {};
    const data: any = {};
    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) return res.status(400).json({ error: "Name must be at least 2 characters" });
      data.name = name.trim();
    }
    if (phone !== undefined) {
      if (phone && !PHONE_RE.test(String(phone))) return res.status(400).json({ error: "Enter a valid phone number" });
      data.phone = phone ? String(phone).trim() : null;
    }
    if (city !== undefined) data.city = city ? String(city).trim() : null;
    if (avatarUrl !== undefined) {
      if (avatarUrl && !/^data:image\/(png|jpe?g|webp);base64,/.test(avatarUrl) && !/^https?:\/\//.test(avatarUrl))
        return res.status(400).json({ error: "Invalid avatar image" });
      if (avatarUrl && avatarUrl.length > 1_500_000) return res.status(400).json({ error: "Avatar image is too large" });
      data.avatarUrl = avatarUrl || null;
    }
    if (prefs) {
      if (prefs.reminders !== undefined) { data.prefEmail = !!prefs.reminders; data.prefSms = !!prefs.reminders; }
      if (prefs.lowStock !== undefined) data.prefPush = !!prefs.lowStock;
    }
    const u = await prisma.user.update({ where: { id: uid(req) }, data });
    res.json(attendeeProfile(u));
  } catch (e) { fail(res, e, "Could not update profile"); }
};

export const changePassword = async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ error: "Current and new password are required" });
    if (String(newPassword).length < 8) return res.status(400).json({ error: "New password must be at least 8 characters" });
    if (newPassword === currentPassword) return res.status(400).json({ error: "New password must differ from the current one" });
    const u = await prisma.user.findUnique({ where: { id: uid(req) } });
    if (!u) return res.status(404).json({ error: "User not found" });
    if (!(await bcrypt.compare(String(currentPassword), u.password))) return res.status(400).json({ error: "Current password is incorrect" });
    await prisma.user.update({ where: { id: u.id }, data: { password: await bcrypt.hash(String(newPassword), 10) } });
    res.json({ message: "Password updated" });
  } catch (e) { fail(res, e, "Could not change password"); }
};

// Organizer profile page

const PAYOUT_METHODS = ["Telebirr Merchant", "CBE Birr Business"];

const organizerProfile = (u: any) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, avatarUrl: u.avatarUrl,
  orgName: u.orgName, orgBio: u.orgBio, orgTin: u.orgTin, orgCity: u.orgCity,
  payoutMethod: u.payoutMethod, kycStatus: u.kycStatus,
  prefEmail: u.prefEmail, prefSms: u.prefSms, prefPush: u.prefPush,
});

export const getOrganizerProfile = handle("auth", async (req, res) => {
  const u = await prisma.user.findUnique({ where: { id: uid(req) } });
  if (!u) return res.status(404).json({ error: "User not found" });
  res.json(organizerProfile(u));
});

export const updateOrganizerProfile = handle("auth", async (req, res) => {
  const b = req.body || {};
  const u = await prisma.user.findUnique({ where: { id: uid(req) } });
  if (!u) return res.status(404).json({ error: "User not found" });
  if (b.payoutMethod && !PAYOUT_METHODS.includes(b.payoutMethod)) return res.status(400).json({ error: "Payout method must be Telebirr Merchant or CBE Birr Business" });
  if (b.orgName !== undefined && !String(b.orgName).trim()) return res.status(400).json({ error: "Organization name is required" });
  const data: any = {};
  for (const k of ["name", "phone", "orgName", "orgBio", "orgTin", "orgCity", "payoutMethod", "avatarUrl"]) if (b[k] !== undefined) data[k] = b[k] === "" ? null : b[k];
  for (const k of ["prefEmail", "prefSms", "prefPush"]) if (typeof b[k] === "boolean") data[k] = b[k];
  if (u.kycStatus === "none" && (data.orgTin || u.orgTin)) data.kycStatus = "pending";
  res.json(organizerProfile(await prisma.user.update({ where: { id: u.id }, data })));
});
