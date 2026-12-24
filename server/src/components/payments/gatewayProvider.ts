import { PaymentGateway } from "./gateway";
import { chapaGateway } from "./chapa";

// Swap the gateway here to move to another provider.
export const getGateway = (): PaymentGateway => chapaGateway;
