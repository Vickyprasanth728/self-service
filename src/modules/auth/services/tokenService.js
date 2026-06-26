import jwt from "jsonwebtoken";
import { env } from "../../../config/env.js";

const parseExpiryToDate = (expiry) => {
  const now = Date.now();
  const match = /^(\d+)([smhd])$/i.exec(expiry);
  if (!match) {
    return new Date(now + 7 * 24 * 60 * 60 * 1000);
  }
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const unitMs = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit];
  return new Date(now + value * unitMs);
};

export const signAccessToken = (payload) =>
  jwt.sign(payload, env.auth.accessTokenSecret, { expiresIn: env.auth.accessTokenExpiry });

export const signRefreshToken = (payload) =>
  jwt.sign(payload, env.auth.refreshTokenSecret, { expiresIn: env.auth.refreshTokenExpiry });

export const verifyAccessToken = (token) => jwt.verify(token, env.auth.accessTokenSecret);
export const verifyRefreshToken = (token) => jwt.verify(token, env.auth.refreshTokenSecret);
export const refreshTokenExpiryDate = () => parseExpiryToDate(env.auth.refreshTokenExpiry);
