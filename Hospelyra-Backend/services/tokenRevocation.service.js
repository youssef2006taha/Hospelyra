import crypto from "node:crypto";
import RevokedToken from "../models/RevokedToken.model.js";

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const isTokenRevoked = async (token) => Boolean(
  await RevokedToken.exists({ tokenHash: hashToken(token) })
);

export const revokeToken = async (token, expiresAt) => {
  const setOnInsert = expiresAt ? { expiresAt } : {};
  await RevokedToken.updateOne(
    { tokenHash: hashToken(token) },
    { $setOnInsert: setOnInsert },
    { upsert: true }
  );
};
