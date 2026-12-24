// The payment gateway interface. Chapa is the only implementation today; another provider only has to
// implement PaymentGateway and be returned by getGateway().

export class GatewayError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

export interface InitializeInput {
  amount: number;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  txRef: string;
  returnUrl: string;
  callbackUrl: string;
  title: string;
  description: string;
}

export type PaymentState = "success" | "failed" | "pending";

export interface PaymentVerification {
  state: PaymentState;
  /** Display label such as "Telebirr", "CBE Birr" or "Card". */
  method: string | null;
}

export interface PaymentGateway {
  readonly name: string;
  readonly notConfiguredMessage: string;
  isConfigured(): boolean;
  initialize(input: InitializeInput): Promise<{ checkoutUrl: string }>;
  verify(txRef: string): Promise<PaymentVerification>;
}
