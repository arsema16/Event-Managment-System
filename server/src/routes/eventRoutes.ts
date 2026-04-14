import { Router } from "express";
import { createEvent, getEvents, getEventById, updateEvent, deleteEvent, registerForEvent, getTicket, getUserRegistrations } from "../controllers/eventController";
import { authMiddleware, adminMiddleware } from "../middleware/auth";

const router = Router();

router.get("/", getEvents);
router.get("/my-registrations", authMiddleware, getUserRegistrations);
router.get("/ticket/:ticketCode", authMiddleware, getTicket);
router.get("/:id", getEventById);
router.post("/:id/register", authMiddleware, registerForEvent);
router.post("/",      authMiddleware, adminMiddleware, createEvent);
router.put("/:id",    authMiddleware, adminMiddleware, updateEvent);
router.delete("/:id", authMiddleware, adminMiddleware, deleteEvent);

export default router;
