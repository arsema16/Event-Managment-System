import { Router } from "express";
import { authMiddleware, adminMiddleware } from "../auth";
import * as c from "./controller";
import { submitContact } from "./contact";

const router = Router();
const adminOnly = [authMiddleware, adminMiddleware];

router.get("/admin/users", ...adminOnly, c.listUsers);
router.patch("/admin/users/:id", ...adminOnly, c.updateUser);
router.delete("/admin/users/:id", ...adminOnly, c.deleteUser);
router.get("/admin/organizers", ...adminOnly, c.listOrganizers);
router.post("/admin/organizers/:id/verify-kyc", ...adminOnly, c.verifyKyc);
router.get("/admin/settings", ...adminOnly, c.getAdminSettings);
router.put("/admin/settings", ...adminOnly, c.updateAdminSettings);

router.post("/public/contact", submitContact);

export default router;
