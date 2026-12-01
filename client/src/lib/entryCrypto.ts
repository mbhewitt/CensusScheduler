import crypto from "crypto";

import type { EntryAnswers } from "@/lib/dataEntry.logic";

// #734: survey answers are encrypted before they reach the database
// (AES-256-GCM, Node's crypto). ENTRY_DATA_KEY = 32 random bytes, base64
// (`openssl rand -base64 32`). The same key must be on every server that
// holds the data (prod and the on-playa box), and backed up: without it the
// answers can't be read. The context (envelope:seq) is bound in as AAD, so a
// ciphertext can't be moved to another form.

const IV = 12;
const TAG = 16;

const dataKey = () => {
  const k = Buffer.from(process.env.ENTRY_DATA_KEY ?? "", "base64");
  return k.length === 32 ? k : null;
};
export const entryKeyReady = () => dataKey() !== null;

export const seal = (answers: EntryAnswers, context: string): Buffer => {
  const key = dataKey();
  if (!key) throw new Error("ENTRY_DATA_KEY is not set");
  const iv = crypto.randomBytes(IV);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([
    cipher.update(JSON.stringify(answers), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
};

export const unseal = (sealed: Buffer, context: string): EntryAnswers => {
  const key = dataKey();
  if (!key) throw new Error("ENTRY_DATA_KEY is not set");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    sealed.subarray(0, IV)
  );
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(sealed.subarray(IV, IV + TAG));
  return JSON.parse(
    Buffer.concat([
      decipher.update(sealed.subarray(IV + TAG)),
      decipher.final(),
    ]).toString("utf8")
  );
};
