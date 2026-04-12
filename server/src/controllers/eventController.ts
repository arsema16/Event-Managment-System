import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

export const createEvent = async (req: Request, res: Response) => {
  try {
    const event = await prisma.event.create({
      data: req.body,
    });
    res.json(event);
  } catch (error) {
    res.status(500).json({ error: "Failed to create event" });
  }
};

export const getEvents = async (req: Request, res: Response) => {
  const events = await prisma.event.findMany({
    orderBy: { createdAt: "desc" },
  });
  res.json(events);
};