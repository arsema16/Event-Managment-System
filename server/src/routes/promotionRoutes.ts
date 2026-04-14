import { Router } from "express";
import {
  createDiscountCode, getDiscountCodes, validateDiscountCode,
  useDiscountCode, deleteDiscountCode,
  sendPromoEmail, getNotifications, markNotificationRead, broadcastNotification,
} from "../controllers/promotionController";
import { authMiddleware, adminMiddleware } from "../middleware/auth";

const router = Router();
const admin  = [authMiddleware, adminMiddleware];

// Discount codes
router.get("/discounts",           ...admin, getDiscountCodes);
router.post("/discounts",          ...admin, createDiscountCode);
router.delete("/discounts/:id",    ...admin, deleteDiscountCode);
router.post("/discounts/validate", authMiddleware, validateDiscountCode);
router.post("/discounts/use",      authMiddleware, useDiscountCode);

// Email
router.post("/email/promo",        ...admin, sendPromoEmail);

// In-app notifications
router.get("/notifications",       authMiddleware, getNotifications);
router.put("/notifications/read",  authMiddleware, markNotificationRead);
router.post("/notifications/broadcast", ...admin, broadcastNotification);

export default router;
