// Ticketing component.
// Responsibility: orders and registrations, atomic seat reservation, pricing and fees, ticket codes,
// the attendee ticket wallet and booking history, and read/check-in access to registrations for other components.
// Provides: ticketingRouter, createOrder, getTicket, ticketQrPng, orderCallbacks (for payments), computeQuote and the
//   registration queries used by scanner and reports.
// Requires: events (event, tier and promo lookups), payments (start a checkout), notifications (ticket-issued message), auth.
export { default as ticketingRouter } from "./routes";
export { createOrder, OrderError, orderCallbacks } from "./orders";
export type { CreateOrderInput } from "./orders";
export { getTicket } from "./controller";
export { ticketQrPng } from "../../shared/qr";
export { computeQuote, promoError, calculateTotal, generateTicketCode } from "./pricing";
export {
  PAID_STATUSES, findRegistrations, findPaidRegistrations, countRegistrations, aggregateRegistrations,
  findRegistrationByCode, findRegistrationById, countOrdersForEvent, countAdmitted, claimCheckIn, setCheckedIn,
  markCheckedInByCode, findTransactions, aggregateTransactions, spendByUser,
} from "./registrations";
