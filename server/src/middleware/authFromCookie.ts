// server/src/middleware/authFromCookie.ts
import type { Request, Response, NextFunction } from "express";
import { resolveAuthenticatedUserFromToken } from "../services/authSession.service.js";

const getStorefrontCookieName = () => process.env.AUTH_COOKIE_NAME || "token";
const getSellerCookieName = () =>
  process.env.SELLER_AUTH_COOKIE_NAME || `${getStorefrontCookieName()}_seller`;
const getAdminCookieName = () =>
  process.env.ADMIN_AUTH_COOKIE_NAME || `${getStorefrontCookieName()}_admin`;

const inferHeaderOrRefererScope = (req: Request): "admin" | "seller" | "account" | null => {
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

const resolveAuthSourceForRequest = (req: Request) => {
  const originalUrl = String(req.originalUrl || "");
  const baseUrl = String(req.baseUrl || "");
  const isSellerInvitationRequest =
    originalUrl.startsWith("/api/seller/invitations") ||
    baseUrl.startsWith("/api/seller/invitations");
  const isStoreApplicationRequest =
    originalUrl.startsWith("/api/user/store-applications") ||
    baseUrl.startsWith("/api/user/store-applications");
  const isSharedUploadRequest =
    originalUrl === "/api/upload" ||
    originalUrl.startsWith("/api/upload?") ||
    baseUrl === "/api/upload";
  const isSellerRequest =
    originalUrl.startsWith("/api/seller") || baseUrl.startsWith("/api/seller");
  const isAdminRequest =
    originalUrl.startsWith("/api/admin") || baseUrl.startsWith("/api/admin");

  if (isAdminRequest) {
    return { cookieNames: [getAdminCookieName()], allowBearerFallback: false };
  }
  if (isSellerInvitationRequest) {
    const inferred = inferHeaderOrRefererScope(req);
    return {
      cookieNames:
        inferred === "seller"
          ? [getSellerCookieName(), getStorefrontCookieName()]
          : [getStorefrontCookieName(), getSellerCookieName()],
      allowBearerFallback: false,
    };
  }
  if (isSellerRequest) {
    return { cookieNames: [getSellerCookieName()], allowBearerFallback: false };
  }
  if (isStoreApplicationRequest) {
    const inferred = inferHeaderOrRefererScope(req);
    return {
      cookieNames:
        inferred === "seller"
          ? [getSellerCookieName(), getStorefrontCookieName()]
          : [getStorefrontCookieName(), getSellerCookieName()],
      allowBearerFallback: false,
    };
  }
  if (isSharedUploadRequest) {
    const onboardingHeader = String(req.headers["x-auth-onboarding"] || "").trim().toLowerCase();
    const referer = String(req.headers.referer || "");
    const isOnboardingUpload =
      onboardingHeader === "store-application" ||
      referer.includes("/seller/store-application");
    if (isOnboardingUpload) {
      return {
        cookieNames: [getSellerCookieName(), getStorefrontCookieName()],
        allowBearerFallback: true,
      };
    }
    const inferred = inferHeaderOrRefererScope(req);
    if (inferred === "admin") {
      return { cookieNames: [getAdminCookieName()], allowBearerFallback: false };
    }
    if (inferred === "seller") {
      return { cookieNames: [getSellerCookieName()], allowBearerFallback: false };
    }
    if (inferred === "account") {
      return { cookieNames: [getStorefrontCookieName()], allowBearerFallback: true };
    }
    return {
      cookieNames: [getStorefrontCookieName(), getSellerCookieName(), getAdminCookieName()],
      allowBearerFallback: true,
    };
  }
  return { cookieNames: [getStorefrontCookieName()], allowBearerFallback: true };
};

export default async function authFromCookie(req: Request, _res: Response, next: NextFunction) {
  try {
    const authSource = resolveAuthSourceForRequest(req);
    const cookieToken = authSource.cookieNames
      .map((name) => (req as any).cookies?.[name])
      .find((value) => typeof value === "string" && value.trim());
    const token =
      cookieToken ||
      (authSource.allowBearerFallback && req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.slice(7)
        : undefined);

    (req as any).user = null;

    if (token) {
      const session = await resolveAuthenticatedUserFromToken(token);
      (req as any).user = session?.authUser ?? null;
    }
  } catch {
    (req as any).user = null;
  }
  next();
}
