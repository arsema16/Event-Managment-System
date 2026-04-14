import { Router } from "express";
import { getWishlist, addToWishlist, removeFromWishlist } from "../controllers/wishlistController";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.get("/",        authMiddleware, getWishlist);
router.post("/:id",    authMiddleware, addToWishlist);
router.delete("/:id",  authMiddleware, removeFromWishlist);

export default router;
