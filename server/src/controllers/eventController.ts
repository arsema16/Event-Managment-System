import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { sendTicketConfirmEmail } from "../services/emailService";
import { sendTicketSMS } from "../services/smsService";
const prisma = new PrismaClient();

export const createEvent = async (req: Request, res: Response) => {
  try {
    const { title, description, date, location, price } = req.body;
    const event = await prisma.event.create({
      data: { title, description, date: new Date(date), location, price: Number(price) },
    });
    res.json(event);
  } catch (error) {
    res.status(500).json({ error: "Failed to create event" });
  }
};

export const getEvents = async (req: Request, res: Response) => {
  try {
    const { q, category, location, date, minPrice, maxPrice, sort } =
      req.query as Record<string, string | undefined>;

    const conditions: any[] = [];

    if (q) {
      conditions.push({
        OR: [
          { title:       { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { location:    { contains: q, mode: "insensitive" } },
        ],
      });
    }

    if (category && category !== "all") {
      conditions.push({
        OR: [
          { title:       { contains: category, mode: "insensitive" } },
          { description: { contains: category, mode: "insensitive" } },
        ],
      });
    }

    if (location) {
      conditions.push({ location: { contains: location, mode: "insensitive" } });
    }

    if (date) {
      const start = new Date(date);
      const end   = new Date(date);
      end.setDate(end.getDate() + 1);
      conditions.push({ date: { gte: start, lt: end } });
    }

    if (minPrice) conditions.push({ price: { gte: Number(minPrice) } });
    if (maxPrice) conditions.push({ price: { lte: Number(maxPrice) } });

    let orderBy: any = { date: "asc" };
    if (sort === "cheapest")  orderBy = { price: "asc" };
    if (sort === "expensive") orderBy = { price: "desc" };
    if (sort === "newest")    orderBy = { createdAt: "desc" };

    const events = await prisma.event.findMany({
      where: conditions.length ? { AND: conditions } : {},
      orderBy,
      include: { _count: { select: { registrations: true } } },
    });

    if (sort === "popular") {
      events.sort((a, b) => b._count.registrations - a._count.registrations);
    }

    res.json(events);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch events" });
  }
};

export const updateEvent = async (req: Request, res: Response) => {
  try {
    const id = String(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
    const updated = await prisma.event.update({
      where: { id },
      data: { ...req.body, date: new Date(req.body.date), price: Number(req.body.price) },
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: "Failed to update event" });
  }
};

export const deleteEvent = async (req: Request, res: Response) => {
  try {
    const id = String(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
    await prisma.event.delete({ where: { id } });
    res.json({ message: "Deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete event" });
  }
};

export const getEventById = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const event = await prisma.event.findUnique({
      where: { id },
      include: { _count: { select: { registrations: true } } },
    });
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(event);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch event" });
  }
};

export const registerForEvent = async (req: Request, res: Response) => {
  try {
    const userId  = (req as any).user.userId;
    const eventId = String(req.params.id);
    const { ticketType = "General Admission", quantity = 1, paymentMethod = "card" } = req.body;

    const existing = await prisma.registration.findFirst({ where: { userId, eventId } });
    if (existing) return res.status(400).json({ error: "Already registered" });

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) return res.status(404).json({ error: "Event not found" });

    const MULTIPLIERS: Record<string, number> = {
      "General Admission": 1,
      "VIP": 2.5,
      "Early Bird": 0.7,
    };
    const multiplier  = MULTIPLIERS[ticketType] ?? 1;
    const totalAmount = Math.round(event.price * multiplier * quantity);

    const registration = await prisma.registration.create({
      data: { userId, eventId, ticketType, quantity, totalAmount, paymentMethod, status: "confirmed" },
      include: { event: true, user: true },
    });

    // Send confirmation email (non-blocking)
    sendTicketConfirmEmail(userId, event.title, registration.ticketCode, ticketType).catch(() => {});

    // Send confirmation SMS (sandbox, non-blocking)
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
    if (user) {
      // Use email as placeholder phone; in production use a real phone field
      const mockPhone = "+251900000000";
      sendTicketSMS(mockPhone, user.name, event.title, registration.ticketCode, ticketType).catch(() => {});
    }

    // Create in-app notification
    await prisma.notification.create({
      data: { userId, title: "Booking Confirmed! 🎟️", message: `Your ${ticketType} ticket for "${event.title}" is confirmed.`, type: "info" },
    }).catch(() => {});

    res.json(registration);
  } catch (error) {
    res.status(500).json({ error: "Failed to register for event" });
  }
};

export const getTicket = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const ticketCode = String(req.params.ticketCode);
    const registration = await prisma.registration.findUnique({
      where: { ticketCode },
      include: { event: true, user: true },
    });
    if (!registration) return res.status(404).json({ error: "Ticket not found" });
    if (registration.userId !== userId) return res.status(403).json({ error: "Forbidden" });
    res.json(registration);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch ticket" });
  }
};

export const getUserRegistrations = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.userId;
    const registrations = await prisma.registration.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(registrations);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch registrations" });
  }
};
