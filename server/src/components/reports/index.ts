// Reports component (report management).
// Responsibility: filtered sales, revenue and attendance reports and the platform analytics shown to organizers and admins.
// Provides: reportsRouter and organizerTotals (sales and fees per organizer).
// Requires: ticketing (registrations and transactions), events (event lists and ownership), auth (user counts, guards),
//   notifications (payout request notices).
export { default as reportsRouter } from "./routes";
export { organizerTotals } from "./admin";
