import { Router } from "express";
import { authMiddleware, requireRole } from "./middleware";
import * as auth from "./controller";
import * as profile from "./profile";

const router = Router();
const attendee = [authMiddleware, requireRole("attendee", "organizer", "admin")];
const organizer = [authMiddleware, requireRole("organizer", "admin")];

router.post("/auth/register", auth.register);
router.post("/auth/login", auth.login);
router.get("/auth/me", authMiddleware, auth.me);
router.post("/auth/verify-email", auth.verifyEmail);
router.post("/auth/resend-verification", authMiddleware, auth.resendVerification);
router.post("/auth/forgot-password", auth.forgotPassword);
router.post("/auth/reset-password", auth.resetPassword);

router.post("/public/email-otp/send", authMiddleware, auth.sendEmailOtp);
router.post("/public/email-otp/verify", authMiddleware, auth.verifyEmailOtp);

router.get("/user/profile", authMiddleware, profile.getBasicProfile);
router.put("/user/profile", authMiddleware, profile.updateBasicProfile);

router.get("/attendee/profile", ...attendee, profile.getAttendeeProfile);
router.put("/attendee/profile", ...attendee, profile.updateAttendeeProfile);
router.put("/attendee/password", ...attendee, profile.changePassword);

router.get("/organizer/profile", ...organizer, profile.getOrganizerProfile);
router.put("/organizer/profile", ...organizer, profile.updateOrganizerProfile);

export default router;
