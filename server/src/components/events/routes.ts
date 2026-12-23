import { Router } from "express";
import { authMiddleware, adminMiddleware, organizerMiddleware, requireRole } from "../auth";
import * as catalogue from "./catalogue";
import * as owner from "./owner";
import * as promos from "./promos";
import * as moderation from "./moderation";
import * as adminEvents from "./adminEvents";
import * as saved from "./saved";

const router = Router();
const admin = [authMiddleware, adminMiddleware];
const organizer = [authMiddleware, organizerMiddleware];
const attendee = [authMiddleware, requireRole("attendee", "organizer", "admin")];

// Public catalogue
router.get("/public/events", catalogue.listEvents);
router.get("/public/events/:id", catalogue.getEvent);
router.get("/public/featured", catalogue.featured);
router.get("/public/trending", catalogue.trending);
router.get("/public/categories", catalogue.categories);
router.get("/public/cities", catalogue.cities);
router.get("/public/organizers/:id", catalogue.organizerProfile);
router.post("/public/organizers/:id/follow", authMiddleware, catalogue.toggleFollow);

// Organizer studio: events, tiers and promo codes
router.post("/organizer/events", ...organizer, owner.createEvent);
router.get("/organizer/events/:id", ...organizer, owner.getEvent);
router.put("/organizer/events/:id", ...organizer, owner.updateEvent);
router.delete("/organizer/events/:id", ...organizer, owner.deleteEvent);
router.post("/organizer/events/:id/tiers", ...organizer, owner.addTier);
router.put("/organizer/tiers/:tierId", ...organizer, owner.updateTier);
router.delete("/organizer/tiers/:tierId", ...organizer, owner.deleteTier);
router.patch("/organizer/tiers/:tierId/pause", ...organizer, owner.setTierActive);
router.get("/organizer/promo-codes", ...organizer, promos.listPromos);
router.post("/organizer/promo-codes", ...organizer, promos.createPromo);
router.delete("/organizer/promo-codes/:id", ...organizer, promos.deletePromo);

// Admin: moderation
router.get("/admin/events", ...admin, moderation.listEvents);
router.get("/admin/approvals", ...admin, moderation.getApprovals);
router.post("/admin/events/:id/approve", ...admin, moderation.approveEvent);
router.post("/admin/events/:id/request-changes", ...admin, moderation.requestChanges);
router.post("/admin/events/:id/suspend", ...admin, moderation.suspendEvent);
router.post("/admin/events/:id/request-permit", ...admin, moderation.requestPermit);
router.post("/admin/events/:id/flag", ...admin, moderation.flagEvent);

// Admin: platform discount codes
router.get("/promo/discounts", ...admin, promos.getDiscountCodes);
router.post("/promo/discounts", ...admin, promos.createDiscountCode);
router.delete("/promo/discounts/:id", ...admin, promos.deleteDiscountCode);
router.post("/promo/discounts/validate", authMiddleware, promos.validateDiscountCode);
router.post("/promo/discounts/use", authMiddleware, promos.useDiscountCode);

// Saved events and followed organizers
router.get("/wishlist", authMiddleware, saved.getWishlist);
router.post("/wishlist/:eventId", authMiddleware, saved.addToWishlist);
router.delete("/wishlist/:eventId", authMiddleware, saved.removeFromWishlist);
router.get("/user/wishlist", authMiddleware, saved.getWishlist);
router.post("/user/wishlist/:eventId", authMiddleware, saved.addToWishlist);
router.delete("/user/wishlist/:eventId", authMiddleware, saved.removeFromWishlist);
router.get("/attendee/saved", ...attendee, saved.getSaved);
router.delete("/attendee/saved/:eventId", ...attendee, saved.removeSaved);
router.get("/attendee/following", ...attendee, saved.getFollowing);
router.delete("/attendee/following/:organizerId", ...attendee, saved.unfollowOrganizer);

// Plain event CRUD (reading is public, writing is admin only). The ticketing router registers
// /events/my-registrations, /events/ticket/:code and /events/:id/register before this one.
router.get("/events", adminEvents.getEvents);
router.get("/events/:id", adminEvents.getEventById);
router.post("/events", ...admin, adminEvents.createEvent);
router.put("/events/:id", ...admin, adminEvents.updateEvent);
router.delete("/events/:id", ...admin, adminEvents.deleteEvent);

export default router;
