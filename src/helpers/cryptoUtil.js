import { createHash } from "node:crypto";

export function getSha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
