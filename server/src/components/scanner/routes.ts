import { Router } from "express";
import { authMiddleware, adminMiddleware, organizerMiddleware } from "../auth";
import * as c from "./controller";

const router = Router();
const organizer = [authMiddleware, organizerMiddleware];

router.post("/organizer/scan", ...organizer, c.scan);
router.get("/organizer/scans", ...organizer, c.scans);
router.get("/organizer/scan-stats", ...organizer, c.scanStats);
router.patch("/organizer/registrations/:id/check-in", ...organizer, c.setCheckIn);

router.post("/admin/checkin", authMiddleware, adminMiddleware, c.checkInByCode);

export default router;
