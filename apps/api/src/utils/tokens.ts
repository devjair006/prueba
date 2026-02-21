import crypto from "node:crypto";

export function generateSecureToken(size = 24) {
  return crypto.randomBytes(size).toString("hex");
}
