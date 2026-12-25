import { Request, Response } from "express";
import { ATTENDEE_ROLES, currentUser, fail, percentOf, toNumber, trimmed } from "../../shared/http";
import { getSettings, setSetting } from "../../shared/settings";
import { countUsers, findUsers, getUserById, updateUserById } from "../auth";
import { hostName } from "../events";
import { kycVerifiedTemplate, notifyUser, sendEmail, messageTemplate } from "../notifications";
import { organizerTotals } from "../reports";
import { spendByUser } from "../ticketing";
import { prisma } from "../../shared/prisma";

const num = (v: unknown) => toNumber(v);

export const listUsers = async (req: Request, res: Response) => {
  try {
    const role = trimmed(req.query.role), status = trimmed(req.query.status), q = trimmed(req.query.q);
    const where: any = {};
    if (role === "attendee") where.role = { in: ATTENDEE_ROLES };
    else if (role === "organizer" || role === "admin") where.role = role;
    if (status === "active" || status === "suspended") where.status = status;
    if (q) where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
    const weekAgo = new Date(Date.now() - 7 * 86400000);
    const [users, spend, totals, orgTotals] = await Promise.all([
      findUsers({
        where, orderBy: { createdAt: "desc" }, take: 200,
        select: { id: true, name: true, email: true, phone: true, role: true, status: true, orgName: true, kycStatus: true, createdAt: true, emailVerified: true },
      }),
      spendByUser(),
      Promise.all([
        countUsers(),
        countUsers({ role: { in: ATTENDEE_ROLES }, emailVerified: true }),
        countUsers({ role: { in: ATTENDEE_ROLES } }),
        countUsers({ status: "suspended" }),
        countUsers({ createdAt: { gte: weekAgo } }),
        countUsers({ status: "active" }),
      ]),
      organizerTotals(),
    ]);
    const [total, verifiedAttendees, attendees, suspended, newThisWeek, active] = totals;
    res.json({
      kpis: { total, verifiedAttendees, verifiedPct: percentOf(verifiedAttendees, attendees), suspended, newThisWeek, active },
      users: users.map((u) => {
        const s = spend.get(u.id);
        const org = orgTotals[u.id];
        return {
          ...u,
          role: u.role === "user" ? "attendee" : u.role,
          orders: s?.orders ?? 0,
          spend: s?.spend ?? 0,
          events: org?.events ?? 0,
          gmv: org?.gmv ?? 0,
        };
      }),
    });
  } catch (e) { fail(res, e, "Failed to load users"); }
};

export const updateUser = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { status, role } = req.body ?? {};
    const data: any = {};
    if (status !== undefined) {
      if (!["active", "suspended"].includes(status)) return res.status(400).json({ error: "Invalid status" });
      data.status = status;
    }
    if (role !== undefined) {
      if (!["attendee", "organizer"].includes(role)) return res.status(400).json({ error: "Role must be attendee or organizer" });
      data.role = role;
    }
    if (!Object.keys(data).length) return res.status(400).json({ error: "Nothing to update" });
    if (currentUser(req)?.userId === id) return res.status(400).json({ error: "You cannot change your own account here" });

    const target = await getUserById(id);
    if (!target) return res.status(404).json({ error: "User not found" });
    if (target.role === "admin") {
      const activeAdmins = await countUsers({ role: "admin", status: "active" });
      if (activeAdmins <= 1) return res.status(400).json({ error: "Cannot demote or suspend the last admin" });
      if (data.role) return res.status(400).json({ error: "Admin roles cannot be changed here" });
    }
    const updated = await updateUserById(id, data, { id: true, name: true, email: true, role: true, status: true });
    // notify the user when their account is suspended or reactivated
    if (data.status === "suspended") {
      sendEmail(target.email, "Your MELA account has been suspended",
        messageTemplate("Your account has been suspended", target.name,
          "Your MELA account has been suspended by an administrator. You will not be able to log in until the suspension is lifted. If you believe this is a mistake, please contact support.")).catch(() => {});
      notifyUser(target.id, { title: "Account suspended", message: "Your account has been suspended by an administrator. Contact support if you believe this is a mistake.", type: "system" }).catch(() => {});
    } else if (data.status === "active" && target.status === "suspended") {
      sendEmail(target.email, "Your MELA account has been reactivated",
        messageTemplate("Your account has been reactivated", target.name,
          "Good news — your MELA account has been reactivated. You can now log in and use the platform as normal.")).catch(() => {});
      notifyUser(target.id, { title: "Account reactivated", message: "Your account has been reactivated. You can now log in normally.", type: "system" }).catch(() => {});
    }
    res.json(updated);
  } catch (e) { fail(res, e, "Failed to update user"); }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (currentUser(req)?.userId === id) return res.status(400).json({ error: "You cannot delete your own account" });
    const target = await getUserById(id);
    if (!target) return res.status(404).json({ error: "User not found" });
    if (target.role === "admin") return res.status(400).json({ error: "Admin accounts cannot be deleted here" });
    // send deletion email before deleting the account
    sendEmail(target.email, "Your MELA account has been deleted",
      messageTemplate("Your account has been deleted", target.name,
        "Your MELA account has been permanently deleted by an administrator. All your data has been removed from our platform. If you believe this was a mistake, please contact support.")).catch(() => {});
    await prisma.user.delete({ where: { id } });
    res.json({ deleted: true, message: `Account for ${target.name} deleted.` });
  } catch (e) { fail(res, e, "Failed to delete user"); }
};

export const listOrganizers = async (req: Request, res: Response) => {
  try {
    const kyc = trimmed(req.query.kyc);
    const where: any = { role: "organizer" };
    if (kyc === "verified") where.kycStatus = "verified";
    else if (kyc === "pending") where.kycStatus = { not: "verified" };
    const [orgs, totals, settings, verified, pending] = await Promise.all([
      findUsers({
        where, orderBy: { createdAt: "desc" }, take: 200,
        select: { id: true, name: true, email: true, orgName: true, orgTin: true, orgCity: true, payoutMethod: true, kycStatus: true },
      }),
      organizerTotals(),
      getSettings(),
      countUsers({ role: "organizer", kycStatus: "verified" }),
      countUsers({ role: "organizer", kycStatus: { not: "verified" } }),
    ]);
    res.json({
      kpis: {
        verified, pending,
        totalPayouts: Object.values(totals).reduce((s, t) => s + t.gmv - t.fees, 0),
        feePercent: num(settings.platformFeePercent),
      },
      organizers: orgs.map((o) => ({
        ...o,
        displayName: hostName(o),
        events: totals[o.id]?.events ?? 0,
        gmv: totals[o.id]?.gmv ?? 0,
      })),
    });
  } catch (e) { fail(res, e, "Failed to load organizers"); }
};

export const verifyKyc = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const org = await getUserById(id);
    if (!org || org.role !== "organizer") return res.status(404).json({ error: "Organizer not found" });
    const updated = await updateUserById(id, { kycStatus: "verified" }, { id: true, kycStatus: true });
    const title = "KYC verified";
    await notifyUser(id, {
      title, message: "Your organizer KYC has been verified. Ticket payouts are now enabled for your account.", type: "system",
      email: { subject: title, html: (name) => kycVerifiedTemplate(name) },
    });
    res.json(updated);
  } catch (e) { fail(res, e, "Failed to verify KYC"); }
};

// Platform settings

const readSettings = async () => {
  const s = await getSettings();
  return {
    platformFeePercent: num(s.platformFeePercent), currency: s.currency,
    requireEventApproval: s.requireEventApproval === "true", enforce2fa: s.enforce2fa === "true",
  };
};

export const getAdminSettings = async (_req: Request, res: Response) => {
  try { res.json(await readSettings()); } catch (e) { fail(res, e, "Failed to load settings"); }
};

export const updateAdminSettings = async (req: Request, res: Response) => {
  try {
    const { platformFeePercent, requireEventApproval, enforce2fa } = req.body ?? {};
    if (platformFeePercent !== undefined) {
      const n = Number(platformFeePercent);
      if (platformFeePercent === "" || !Number.isFinite(n) || n < 0 || n > 100) return res.status(400).json({ error: "Platform fee must be between 0 and 100" });
      await setSetting("platformFeePercent", String(n));
    }
    if (requireEventApproval !== undefined) await setSetting("requireEventApproval", String(!!requireEventApproval));
    if (enforce2fa !== undefined) await setSetting("enforce2fa", String(!!enforce2fa));
    res.json(await readSettings());
  } catch (e) { fail(res, e, "Failed to save settings"); }
};
