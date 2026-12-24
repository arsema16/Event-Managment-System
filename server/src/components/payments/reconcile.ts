import { getGateway } from "./gatewayProvider";
import { forgetCheckoutUrl } from "./checkoutUrls";
import { orders } from "./orderCallbacks";

// Unpaid orders are released after this long so abandoned checkouts do not hold seats.
export const PENDING_TTL_MS = 30 * 60 * 1000;

export type OrderState = "success" | "failed" | "pending";

const fromDb = (status: string): OrderState => (status === "settled" ? "success" : status === "pending" ? "pending" : "failed");

async function settle(reference: string, method?: string | null) {
  const claimed = await orders().markPaid(reference, method);
  if (claimed) await forgetCheckoutUrl(reference);
  return claimed;
}

async function release(reference: string) {
  const released = await orders().markFailed(reference);
  await forgetCheckoutUrl(reference);
  return released;
}

/**
 * Asks the gateway about an order and applies the answer. Safe to call repeatedly or concurrently:
 * the ticketing callbacks only change an order that is still pending. The browser is never trusted.
 */
export async function verifyAndApply(reference: string): Promise<{ state: OrderState; found: boolean }> {
  const txn = await orders().findPayment(reference);
  if (!txn) return { state: "failed", found: false };
  if (txn.status === "settled" || txn.status === "refunded") return { state: "success", found: true };
  if (txn.amount <= 0) return { state: fromDb(txn.status), found: true };

  const v = await getGateway().verify(reference);
  if (v.state === "success") {
    if (txn.status === "failed") {
      const revived = await orders().revivePaid(reference, v.method);
      return { state: revived ? "success" : "failed", found: true };
    }
    await settle(reference, v.method);
    return { state: "success", found: true };
  }
  if (v.state === "failed") {
    await release(reference);
    return { state: "failed", found: true };
  }
  if (txn.status === "failed") return { state: "failed", found: true };
  if (Date.now() - new Date(txn.createdAt).getTime() > PENDING_TTL_MS) { await release(reference); return { state: "failed", found: true }; }
  return { state: "pending", found: true };
}

/** Expires pending orders older than the TTL, after one last check with the gateway. Returns how many were released. */
export async function expireStalePending(): Promise<number> {
  const gateway = getGateway();
  const stale = await orders().listStalePending(new Date(Date.now() - PENDING_TTL_MS), 50);
  let released = 0;
  for (const reference of stale) {
    try {
      if (gateway.isConfigured()) {
        const v = await gateway.verify(reference);
        if (v.state === "success") { await settle(reference, v.method); continue; }
      }
      if (await release(reference)) released++;
    } catch (e) { console.error("[payments] expire skipped", reference, (e as Error).message); }
  }
  return released;
}
