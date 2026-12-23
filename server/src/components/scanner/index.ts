// Scanner component (gate check-in).
// Responsibility: validate a scanned QR or ticket code, detect duplicates, check the ticket in, and keep the scan log and gate stats.
// Provides: scannerRouter and normalizeCode.
// Requires: ticketing (registration lookup and the atomic check-in), events (ownership checks), auth (guards).
export { default as scannerRouter } from "./routes";
export { normalizeCode } from "./controller";
