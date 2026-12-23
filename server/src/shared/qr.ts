import QRCode from "qrcode";

export const ticketQrPng = (ticketCode: string): Promise<Buffer> =>
  QRCode.toBuffer(ticketCode, { type: "png", width: 320, margin: 1, errorCorrectionLevel: "M" });
