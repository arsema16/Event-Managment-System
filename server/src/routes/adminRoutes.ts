import { Router } from "express";
import { getStats, getEventAttendees, getRevenueReport, checkInTicket } from "../controllers/adminController";
import { authMiddleware, adminMiddleware } from "../middleware/auth";

const router = Router();
const guard  = [authMiddleware, adminMiddleware];

router.get("/stats",                  ...guard, getStats);
router.get("/revenue",                ...guard, getRevenueReport);
router.get("/events/:id/attendees",   ...guard, getEventAttendees);
router.post("/checkin",               ...guard, checkInTicket);

export default router;
