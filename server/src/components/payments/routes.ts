import express, { Router } from "express";
import { authMiddleware, adminMiddleware } from "../auth";
import { getStatus, verifyPayment, verifyTransaction, chapaWebhook } from "./controller";

// Mounted before express.json() in app.ts because the webhook needs the raw body.
const router = Router();

router.get("/payments/status", getStatus);
router.post("/payments/chapa/webhook", express.raw({ type: () => true, limit: "1mb" }), chapaWebhook);
router.get("/payments/verify/:reference", authMiddleware, verifyPayment);

router.post("/admin/transactions/:id/verify", authMiddleware, adminMiddleware, verifyTransaction);

export default router;
