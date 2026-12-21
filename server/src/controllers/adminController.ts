import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

// Overall stats
export const getStats = async (req: Request, res: Response) => {
  try {
    const [totalEvents, totalRegistrations, totalUsers, revenue] = await Promise.all([
      prisma.event.count(),
      prisma.registration.count(),
      prisma.user.count({ where: { role: "user" } }),
      prisma.registration.aggregate({ _sum: { totalAmount: true } }),
    ]);
    res.json({
      totalEvents,
      totalRegistrations,
      totalUsers,
      totalRevenue: revenue._sum.totalAmount ?? 0,
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch stats" });
  }
};

// Per-event attendees
export const getEventAttendees = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const registrations = await prisma.registration.findMany({
      where: { eventId: id },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(registrations);
  } catch {
    res.status(500).json({ error: "Failed to fetch attendees" });
  }
};

// Revenue per event
export const getRevenueReport = async (req: Request, res: Response) => {
  try {
    const events = await prisma.event.findMany({
      include: {
        registrations: { select: { totalAmount: true, quantity: true, ticketType: true, status: true } },
        _count: { select: { registrations: true } },
      },
      orderBy: { date: "asc" },
    });

    const report = events.map((e) => {
      const revenue   = e.registrations.reduce((s, r) => s + r.totalAmount, 0);
      const tickets   = e.registrations.reduce((s, r) => s + r.quantity, 0);
      const byType    = e.registrations.reduce((acc: Record<string, number>, r) => {
        acc[r.ticketType] = (acc[r.ticketType] || 0) + r.quantity;
        return acc;
      }, {});
      return { id: e.id, title: e.title, date: e.date, location: e.location, price: e.price, revenue, tickets, registrations: e._count.registrations, byType };
    });

    res.json(report);
  } catch {
    res.status(500).json({ error: "Failed to fetch revenue report" });
  }
};

// QR check-in
export const checkInTicket = async (req: Request, res: Response) => {
  try {
    const { ticketCode } = req.body;
    if (!ticketCode) return res.status(400).json({ error: "Ticket code required" });

    const registration = await prisma.registration.findUnique({
      where: { ticketCode },
      include: { event: true, user: { select: { name: true, email: true } } },
    });

    if (!registration) return res.status(404).json({ error: "Ticket not found" });
    if (registration.status === "checked-in")
      return res.status(400).json({ error: "Already checked in", registration });

    const updated = await prisma.registration.update({
      where: { ticketCode },
      data: { status: "checked-in" },
      include: { event: true, user: { select: { name: true, email: true } } },
    });

    res.json({ success: true, registration: updated });
  } catch {
    res.status(500).json({ error: "Check-in failed" });
  }
};
