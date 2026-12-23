import { Router } from "express";
import { authMiddleware, requireRole } from "../auth";
import * as orders from "./controller";
import * as attendee from "./attendee";

const router = Router();
const attendeeOnly = [authMiddleware, requireRole("attendee", "organizer", "admin")];

// These /events/... routes must be registered before the events router, whose /events/:id would otherwise match them.
router.get("/events/my-registrations", authMiddleware, orders.listMyRegistrations);
router.get("/events/ticket/:ticketCode", authMiddleware, orders.showTicket);
router.post("/events/:id/register", authMiddleware, orders.placeOrder);

router.get("/public/quote", orders.previewQuote);
router.get("/public/promo/validate", orders.previewPromo);

router.get("/attendee/dashboard", ...attendeeOnly, attendee.getDashboard);
router.get("/attendee/tickets", ...attendeeOnly, attendee.getTickets);
router.get("/attendee/upcoming", ...attendeeOnly, attendee.getUpcoming);
router.get("/attendee/history", ...attendeeOnly, attendee.getHistory);

export default router;
