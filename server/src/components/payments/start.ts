import { getGateway } from "./gatewayProvider";
import { appUrl, apiPublicUrl } from "./chapa";
import { rememberCheckoutUrl } from "./checkoutUrls";

export interface StartPaymentInput {
  amount: number;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  reference: string;
  ticketCode: string;
  description: string;
}

/** Opens a hosted checkout for an order. Throws GatewayError when the provider cannot start it. */
export async function startPayment(input: StartPaymentInput): Promise<{ checkoutUrl: string }> {
  const { checkoutUrl } = await getGateway().initialize({
    amount: input.amount,
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    phone: input.phone,
    txRef: input.reference,
    returnUrl: `${appUrl()}/payment-confirmation/${input.ticketCode}?ref=${encodeURIComponent(input.reference)}`,
    callbackUrl: `${apiPublicUrl()}/api/payments/chapa/webhook`,
    title: "MELA Tickets",
    description: input.description,
  });
  await rememberCheckoutUrl(input.reference, checkoutUrl);
  return { checkoutUrl };
}
