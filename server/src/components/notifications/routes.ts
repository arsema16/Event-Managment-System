import { Router, RequestHandler } from "express";
import * as c from "./controller";

// The auth component depends on notifications (it sends e-mails), so the guards are handed in by app.ts
// instead of being imported from auth.
export interface RouteGuards {
  authenticated: RequestHandler[];
  attendee: RequestHandler[];
  admin: RequestHandler[];
}

export function createNotificationRoutes(guards: RouteGuards) {
  const router = Router();

  router.get("/attendee/notifications", ...guards.attendee, c.listMine);
  router.put("/attendee/notifications/read", ...guards.attendee, c.markRead);
  router.delete("/attendee/notifications/:id", ...guards.attendee, c.remove);

  router.get("/promo/notifications", ...guards.authenticated, c.listRecent);
  router.put("/promo/notifications/read", ...guards.authenticated, c.markAllRead);
  router.post("/promo/notifications/broadcast", ...guards.admin, c.broadcastToUsers);
  router.post("/promo/email/promo", ...guards.admin, c.sendPromoEmail);

  router.get("/admin/notifications", ...guards.admin, c.adminOverview);
  router.post("/admin/notifications/broadcast", ...guards.admin, c.adminBroadcast);

  return router;
}
