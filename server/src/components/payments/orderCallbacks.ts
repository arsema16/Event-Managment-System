// What the payments component needs from ticketing. app.ts plugs the ticketing implementation in with
// setOrderCallbacks(), so payments never imports ticketing.

export interface PaymentRecord {
  id: string;
  reference: string;
  userId: string;
  eventId: string;
  amount: number;
  status: string;
  createdAt: Date;
  registration?: { ticketCode: string; status: string; eventId: string } | null;
}

export interface OrderCallbacks {
  findPayment(reference: string): Promise<PaymentRecord | null>;
  findPaymentById(id: string): Promise<PaymentRecord | null>;
  /** Marks a pending order paid and issues the tickets. True only for the call that actually did it. */
  markPaid(reference: string, method?: string | null): Promise<boolean>;
  /** Cancels a pending order and gives back the seats and promo use. True only for the call that did it. */
  markFailed(reference: string): Promise<boolean>;
  /** A payment that succeeded after the order expired: re-reserve the seats if any are left. */
  revivePaid(reference: string, method?: string | null): Promise<boolean>;
  listStalePending(olderThan: Date, limit: number): Promise<string[]>;
}

let callbacks: OrderCallbacks | null = null;

export const setOrderCallbacks = (impl: OrderCallbacks) => { callbacks = impl; };

export const orders = (): OrderCallbacks => {
  if (!callbacks) throw new Error("Order callbacks are not configured");
  return callbacks;
};
