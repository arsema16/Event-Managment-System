import { Request, Response } from "express";
import { prisma } from "../../shared/prisma";

// Plain event CRUD on /api/events. Only admins can write; reading is public.

export const createEvent = async (req: Request, res: Response) => {
  try {
    const { title, description, date, location, price } = req.body;
    const event = await prisma.event.create({
      data: { title, description, date: new Date(date), location, price: Number(price) },
    });
    res.json(event);
  } catch {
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
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { location: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    if (category && category !== "all") {
      conditions.push({
        OR: [
          { title: { contains: category, mode: "insensitive" } },
          { description: { contains: category, mode: "insensitive" } },
        ],
      });
    }

    if (location) conditions.push({ location: { contains: location, mode: "insensitive" } });

    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      conditions.push({ date: { gte: start, lt: end } });
    }

    if (minPrice) conditions.push({ price: { gte: Number(minPrice) } });
    if (maxPrice) conditions.push({ price: { lte: Number(maxPrice) } });

    let orderBy: any = { date: "asc" };
    if (sort === "cheapest") orderBy = { price: "asc" };
    if (sort === "expensive") orderBy = { price: "desc" };
    if (sort === "newest") orderBy = { createdAt: "desc" };

    const events = await prisma.event.findMany({
      where: conditions.length ? { AND: conditions } : {},
      orderBy,
      include: { _count: { select: { registrations: true } } },
    });

    if (sort === "popular") events.sort((a, b) => b._count.registrations - a._count.registrations);

    res.json(events);
  } catch {
    res.status(500).json({ error: "Failed to fetch events" });
  }
};

export const getEventById = async (req: Request, res: Response) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: String(req.params.id) },
      include: { _count: { select: { registrations: true } } },
    });
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(event);
  } catch {
    res.status(500).json({ error: "Failed to fetch event" });
  }
};

export const updateEvent = async (req: Request, res: Response) => {
  try {
    const updated = await prisma.event.update({
      where: { id: String(req.params.id) },
      data: { ...req.body, date: new Date(req.body.date), price: Number(req.body.price) },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: "Failed to update event" });
  }
};

export const deleteEvent = async (req: Request, res: Response) => {
  try {
    await prisma.event.delete({ where: { id: String(req.params.id) } });
    res.json({ message: "Deleted successfully" });
  } catch {
    res.status(500).json({ error: "Failed to delete event" });
  }
};
