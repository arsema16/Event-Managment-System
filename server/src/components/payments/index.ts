// Payments component (payment adapter).
// Responsibility: talk to the payment gateway (Chapa today) to start a checkout, verify a payment and handle the
// webhook, then settle, release or expire the order. Chapa sits behind the PaymentGateway interface so another provider could replace it.
// Provides: paymentsRouter, startPayment, verifyAndApply, expireStalePending, getPendingCheckoutUrl, isPaymentConfigured,
//   the PaymentGateway interface and GatewayError.
// Requires: auth (route guards) and an OrderCallbacks implementation from ticketing, plugged in by app.ts with setOrderCallbacks.
import { getGateway } from "./gatewayProvider";

export { default as paymentsRouter } from "./routes";
export { startPayment } from "./start";
export type { StartPaymentInput } from "./start";
export { verifyAndApply, expireStalePending, PENDING_TTL_MS } from "./reconcile";
export { getPendingCheckoutUrl } from "./checkoutUrls";
export { setOrderCallbacks } from "./orderCallbacks";
export type { OrderCallbacks, PaymentRecord } from "./orderCallbacks";
export { GatewayError } from "./gateway";
export type { PaymentGateway, PaymentVerification } from "./gateway";

export const isPaymentConfigured = () => getGateway().isConfigured();
export const paymentNotConfiguredMessage = () => getGateway().notConfiguredMessage;
