// server/src/middleware/requireAuth.ts
import type { Request, Response, NextFunction } from "express";
import { resolveAuthenticatedUserFromToken } from "../services/authSession.service.js";

const getStorefrontCookieName = () => process.env.AUTH_COOKIE_NAME || "token";
const getSellerCookieName = () =>
  process.env.SELLER_AUTH_COOKIE_NAME || `${getStorefrontCookieName()}_seller`;
const getAdminCookieName = () =>
  process.env.ADMIN_AUTH_COOKIE_NAME || `${getStorefrontCookieName()}_admin`;

const isSellerRequest = (req: Request) => {
  const originalUrl = String(req.originalUrl || "");
  const baseUrl = String(req.baseUrl || "");
  return originalUrl.startsWith("/api/seller") || baseUrl.startsWith("/api/seller");
};

const isAdminRequest = (req: Request) => {
  const originalUrl = String(req.originalUrl || "");
  const baseUrl = String(req.baseUrl || "");
  return originalUrl.startsWith("/api/admin") || baseUrl.startsWith("/api/admin");
};

const inferScopeHint = (req: Request): "admin" | "seller" | "account" | null => {
  const headerScope = String(req.headers["x-auth-scope"] || "").trim().toLowerCase();
  if (headerScope === "admin") return "admin";
  if (headerScope === "seller") return "seller";
  if (headerScope === "account" || headerScope === "storefront") return "account";

  const referer = String(req.headers.referer || "");
  if (referer) {
    try {
      const refPath = new URL(referer).pathname;
      if (refPath.startsWith("/admin")) return "admin";
      if (refPath.startsWith("/seller")) return "seller";
    } catch {
      // ignore malformed referer
    }
  }
  return null;
};

const resolveCookieNamesForRequest = (req: Request) => {
  const originalUrl = String(req.originalUrl || "");
  const baseUrl = String(req.baseUrl || "");

  if (
    originalUrl.startsWith("/api/seller/invitations") ||
    baseUrl.startsWith("/api/seller/invitations")
  ) {
    const hinted = inferScopeHint(req);
    return hinted === "seller"
      ? [getSellerCookieName(), getStorefrontCookieName()]
      : [getStorefrontCookieName(), getSellerCookieName()];
  }

  if (
    originalUrl.startsWith("/api/user/store-applications") ||
    baseUrl.startsWith("/api/user/store-applications")
  ) {
    const hinted = inferScopeHint(req);
    return hinted === "seller"
      ? [getSellerCookieName(), getStorefrontCookieName()]
      : [getStorefrontCookieName(), getSellerCookieName()];
  }

  if (isSellerRequest(req)) {
    return [getSellerCookieName()];
  }
  if (isAdminRequest(req)) {
    return [getAdminCookieName()];
  }
  return [getStorefrontCookieName()];
};

export default async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if ((req as any).user) {
    return next();
  }

  const token =
    resolveCookieNamesForRequest(req)
      .map((cookieName) => (req as any).cookies?.[cookieName])
      .find((cookieValue) => typeof cookieValue === "string" && cookieValue.trim()) || null;
  if (!token) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    const session = await resolveAuthenticatedUserFromToken(token);
    if (!session) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    (req as any).user = session.authUser;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
}
