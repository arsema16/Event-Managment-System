// Admin component (admin console).
// Responsibility: the admin endpoints that do not belong to another component: users, organizer KYC, platform settings and the public contact form.
// Provides: adminRouter.
// Requires: auth (user queries, guards), reports (sales per organizer), ticketing (spend per user),
//   events (organizer display name), notifications (KYC and contact e-mails).
export { default as adminRouter } from "./routes";
