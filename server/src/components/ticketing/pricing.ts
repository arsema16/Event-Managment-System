// Pure pricing and ticket-code helpers (no I/O) so they are easy to unit test.
import crypto from "crypto";

export const TICKET_MULTIPLIERS: Record<string, number> = {
  "General Admission": 1,
  "VIP": 2.5,
  "Early Bird": 0.7,
};

export const calculateTotal = (basePrice: number, ticketType: string, quantity: number): number => {
  const multiplier = TICKET_MULTIPLIERS[ticketType] ?? 1;
  return Math.round(basePrice * multiplier * quantity);
};

export const generateTicketCode = () => {
  const digits = String(crypto.randomInt(0, 10000)).padStart(4, "0");
  let letters = "";
  for (let i = 0; i < 3; i++) letters += String.fromCharCode(65 + crypto.randomInt(0, 26));
  return `TKT-${digits}-${letters}`;
};

export const generateTxnRef = () => `TXN-${String(crypto.randomInt(0, 1000000)).padStart(6, "0")}`;

export interface PromoLike {
  code: string; discount: number; fixedAmount: number | null; tierName: string | null;
  maxUses: number; usedCount: number; expiresAt: Date | null; active: boolean;
  eventId: string | null; organizerId: string | null;
}

/** Returns an error message if the promo cannot be applied, otherwise null. */
export const promoError = (p: PromoLike | null, ctx: { eventId: string; organizerId?: string | null; tierName: string; now?: Date }): string | null => {
  if (!p || !p.active) return "Invalid promo code";
  if (p.expiresAt && p.expiresAt.getTime() < (ctx.now ?? new Date()).getTime()) return "This promo code has expired";
  if (p.usedCount >= p.maxUses) return "This promo code has reached its usage limit";
  if (p.eventId && p.eventId !== ctx.eventId) return "This promo code is not valid for this event";
  if (p.organizerId && p.organizerId !== ctx.organizerId) return "This promo code is not valid for this event";
  if (p.tierName && p.tierName !== ctx.tierName) return `This promo code only applies to ${p.tierName}`;
  return null;
};

/** Subtotal, promo discount, platform fee (charged on the discounted amount) and total, all in whole ETB. */
export const computeQuote = (opts: { price: number; quantity: number; feePercent: number; promo?: PromoLike | null }) => {
  const subtotal = Math.round(opts.price * opts.quantity);
  let discount = 0;
  if (opts.promo) {
    discount = opts.promo.fixedAmount && opts.promo.fixedAmount > 0
      ? Math.min(Math.round(opts.promo.fixedAmount), subtotal)
      : Math.round((subtotal * Math.min(Math.max(opts.promo.discount, 0), 100)) / 100);
  }
  const taxable = subtotal - discount;
  const fee = taxable > 0 ? Math.round((taxable * Math.max(opts.feePercent, 0)) / 100) : 0;
  return { subtotal, discount, fee, total: taxable + fee };
};
