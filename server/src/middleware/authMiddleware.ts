import { Request, Response, NextFunction } from "express";
import { resolveAuthenticatedUserFromToken } from "../services/authSession.service.js";

const getStorefrontCookieName = () => process.env.AUTH_COOKIE_NAME || "token";
const getSellerCookieName = () =>
  process.env.SELLER_AUTH_COOKIE_NAME || `${getStorefrontCookieName()}_seller`;
const getAdminCookieName = () =>
  process.env.ADMIN_AUTH_COOKIE_NAME || `${getStorefrontCookieName()}_admin`;

const inferScopeFromRequest = (req: Request): "admin" | "seller" | "account" | null => {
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

const isStoreApplicationOnboardingRequest = (req: Request): boolean => {
  const onboardingHeader = String(req.headers["x-auth-onboarding"] || "").trim().toLowerCase();
  if (onboardingHeader === "store-application") return true;
  const referer = String(req.headers.referer || "");
  if (referer) {
    try {
      const refPath = new URL(referer).pathname;
      if (refPath.startsWith("/seller/store-application")) return true;
    } catch {
      // ignore malformed referer
    }
  }
  return false;
};

const resolveCookieNamesForRequest = (req: Request): string[] => {
  const originalUrl = String(req.originalUrl || "");
  const baseUrl = String(req.baseUrl || "");
  const isAdminRequest =
    originalUrl.startsWith("/api/admin") || baseUrl.startsWith("/api/admin");
  if (isAdminRequest) return [getAdminCookieName()];

  const isSellerRequest =
    originalUrl.startsWith("/api/seller") || baseUrl.startsWith("/api/seller");
  if (isSellerRequest) return [getSellerCookieName()];

  const isSharedUpload =
    originalUrl === "/api/upload" ||
    originalUrl.startsWith("/api/upload?") ||
    baseUrl === "/api/upload";
  if (isSharedUpload) {
    if (isStoreApplicationOnboardingRequest(req)) {
      return [getSellerCookieName(), getStorefrontCookieName()];
    }
    const inferred = inferScopeFromRequest(req);
    if (inferred === "admin") return [getAdminCookieName()];
    if (inferred === "seller") return [getSellerCookieName()];
    if (inferred === "account") return [getStorefrontCookieName()];
    return [getStorefrontCookieName(), getSellerCookieName(), getAdminCookieName()];
  }

  return [getStorefrontCookieName()];
};

export const protect = (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void | Response> | Response => {
  const token =
    resolveCookieNamesForRequest(req)
      .map((cookieName) => req.cookies?.[cookieName])
      .find((value) => typeof value === "string" && value.trim()) || null;
  if (!token) return res.sendStatus(401);
  return resolveAuthenticatedUserFromToken(token)
    .then((session) => {
      if (!session) {
        return res.sendStatus(401);
      }
      (req as any).user = {
        ...session.payload,
        id: session.authUser.id,
        email: session.authUser.email,
        name: session.authUser.name,
        role: session.authUser.role,
        status: session.authUser.status,
      };
      return next();
    })
    .catch(() => res.sendStatus(401));
};

export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const userRole = ((req as any).user?.role || '').toLowerCase();
    const allowed = roles.map(r => r.toLowerCase());
    if (!allowed.includes(userRole)) {
      return res.status(403).json({ 
        status: 'fail',
        message: 'You do not have permission to perform this action' 
      });
    }
    next();
  };
};
