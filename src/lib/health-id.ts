import { randomBytes } from "crypto";

export function generateHealthId() {
  const value = randomBytes(5).toString("hex").toUpperCase();
  return `LFR-${value.slice(0, 5)}-${value.slice(5)}`;
}
