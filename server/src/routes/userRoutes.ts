import { Router } from "express";
import { getProfile, updateProfile, getWishlist, addToWishlist, removeFromWishlist } from "../controllers/userController";
import { authMiddleware } from "../middleware/auth";

const router = Router();

router.get("/profile",                    authMiddleware, getProfile);
router.put("/profile",                    authMiddleware, updateProfile);
router.get("/wishlist",                   authMiddleware, getWishlist);
router.post("/wishlist/:eventId",         authMiddleware, addToWishlist);
router.delete("/wishlist/:eventId",       authMiddleware, removeFromWishlist);

export default router;
