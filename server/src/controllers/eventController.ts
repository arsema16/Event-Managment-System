import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const createEvent = async (req: Request, res: Response) => {
  try {
    const { title, description, date, location, price } = req.body;

    const event = await prisma.event.create({
      data: {
        title,
        description,
        date: new Date(date),
        location,
        price: Number(price),
      },
    });

    res.json(event);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to create event" });
  }
};

export const getEvents = async (req: Request, res: Response) => {
  const events = await prisma.event.findMany({
    orderBy: { createdAt: "desc" },
  });
  res.json(events);
};