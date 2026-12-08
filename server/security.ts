/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import crypto from "node:crypto";

const key = () => {
  const source =
    process.env.KAALAJI_MASTER_KEY ||
    process.env.MASTER_KEY ||
    process.env.MANUS_JWT_SECRET ||
    process.env.MANUS_API_KEY;
  if (!source && process.env.NODE_ENV !== "test")
    throw new Error("A managed encryption secret is required");
  return crypto
    .createHash("sha256")
    .update(source || "test-only-key")
    .digest();
};

export function encryptSensitive(
  value: string | null | undefined
): string | null {
  if (value == null) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptSensitive(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  try {
    const [iv, tag, ciphertext] = value
      .split(".")
      .map(part => Buffer.from(part, "base64url"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
