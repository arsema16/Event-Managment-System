import { Request, Response } from "express";
import { currentUser } from "../../shared/http";
import { GatewayError } from "./gateway";
import { getGateway } from "./gatewayProvider";
import { verifyWebhookSignature } from "./chapa";
import { orders } from "./orderCallbacks";
import { verifyAndApply } from "./reconcile";

export const getStatus = (_req: Request, res: Response) => {
  const gateway = getGateway();
  res.json({ chapaConfigured: gateway.isConfigured(), provider: gateway.name, currency: "ETB" });
};

const errorOut = (res: Response, e: unknown, fallback: string) => {
  if (e instanceof GatewayError) return res.status(e.status === 503 ? 503 : 502).json({ error: e.message });
  console.error("[payments]", e);
  return res.status(500).json({ error: fallback });
};

// The buyer (or an admin) asks the gateway directly; the order is settled at most once.
export const verifyPayment = async (req: Request, res: Response) => {
  try {
    const { userId, role } = currentUser(req);
    const reference = String(req.params.reference);
    const txn = await orders().findPayment(reference);
    if (!txn) return res.status(404).json({ error: "Payment not found" });
    if (txn.userId !== userId && role !== "admin") return res.status(403).json({ error: "Forbidden" });
    const { state } = await verifyAndApply(reference);
    const fresh = await orders().findPayment(reference);
    res.json({
      state, reference,
      transactionStatus: fresh?.status ?? txn.status,
      registrationStatus: fresh?.registration?.status ?? null,
      ticketCode: txn.registration?.ticketCode ?? null,
      eventId: txn.eventId,
      amount: txn.amount,
    });
  } catch (e) { errorOut(res, e, "Could not verify the payment"); }
};

// Admin button on the transactions page: re-check one pending payment with the gateway.
export const verifyTransaction = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const txn = await orders().findPaymentById(id);
    if (!txn) return res.status(404).json({ error: "Transaction not found" });
    if (txn.status !== "pending") return res.status(400).json({ error: "Only pending transactions can be verified" });
    const gateway = getGateway();
    if (!gateway.isConfigured()) return res.status(503).json({ error: gateway.notConfiguredMessage });
    const { state } = await verifyAndApply(txn.reference);
    const updated = await orders().findPaymentById(id);
    res.json({ id, reference: txn.reference, status: updated?.status ?? txn.status, chapaState: state });
  } catch (e) { errorOut(res, e, "Failed to verify transaction"); }
};

// The webhook body arrives raw (see routes) so the HMAC is computed over the exact bytes Chapa sent.
// The payload is never trusted for the outcome: we re-verify with Chapa, which makes replays harmless.
export const chapaWebhook = async (req: Request, res: Response) => {
  const raw: Buffer | string = Buffer.isBuffer(req.body) ? req.body : typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
  if (!verifyWebhookSignature(raw, req.headers as Record<string, unknown>)) return res.status(401).json({ error: "Invalid signature" });
  let payload: any = {};
  try { payload = JSON.parse(raw.toString("utf8")); } catch { return res.status(400).json({ error: "Invalid payload" }); }
  const reference = String(payload.merchant_reference ?? payload.data?.merchant_reference ?? payload.tx_ref ?? payload.trx_ref ?? payload.reference ?? "");
  if (!reference) return res.status(200).json({ received: true });
  try {
    await verifyAndApply(reference);
    res.json({ received: true });
  } catch (e) {
    console.error("[payments] webhook processing failed", e);
    res.status(500).json({ error: "Processing failed" }); // Chapa retries
  }
};
