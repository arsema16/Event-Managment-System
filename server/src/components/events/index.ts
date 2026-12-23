// Events component.
// Responsibility: events, ticket tiers, promo codes, the public catalogue, organizer event management,
// admin moderation, and the saved-events and followed-organizers lists.
// Provides: eventsRouter, findEvent, findEvents, countEvents, findTier, listActiveTiers, findPromoByCode,
//   loadOwnedEvent, eventScope, eventCard, adminEventRow, hostName, listSavedWithTiers, setOrderCounter.
// Requires: auth (guards, optional user), notifications (moderation and approval notices),
//   and an order counter from ticketing that app.ts plugs in with setOrderCounter.
export { default as eventsRouter } from "./routes";
export {
  findEvent, findEvents, countEvents, findTier, listActiveTiers, findPromoByCode,
  loadOwnedEvent, eventScope, setOrderCounter,
} from "./service";
export { eventCard, listSavedWithTiers } from "./saved";
export { adminEventRow, hostName, ORGANIZER_INCLUDE } from "./moderation";
