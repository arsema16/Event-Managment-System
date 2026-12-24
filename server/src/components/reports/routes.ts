import { Router } from "express";
import { authMiddleware, adminMiddleware, organizerMiddleware } from "../auth";
import * as organizer from "./organizer";
import * as admin from "./admin";

const router = Router();
const organizerOnly = [authMiddleware, organizerMiddleware];
const adminOnly = [authMiddleware, adminMiddleware];

router.get("/organizer/dashboard", ...organizerOnly, organizer.dashboard);
router.get("/organizer/events", ...organizerOnly, organizer.eventSummaries);
router.get("/organizer/attendees", ...organizerOnly, organizer.attendance);
router.get("/organizer/sales", ...organizerOnly, organizer.sales);
router.post("/organizer/payout-request", ...organizerOnly, organizer.requestPayout);

router.get("/admin/overview", ...adminOnly, admin.getOverview);
router.get("/admin/stats", ...adminOnly, admin.getStats);
router.get("/admin/revenue", ...adminOnly, admin.getRevenueReport);
router.get("/admin/events/:id/attendees", ...adminOnly, admin.getEventAttendees);
router.get("/admin/transactions", ...adminOnly, admin.listTransactions);
router.get("/admin/reports", ...adminOnly, admin.getReports);

router.get("/public/stats", admin.platformStats);

export default router;
