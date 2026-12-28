import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext.jsx";
import AdminGuard from "./components/AdminGuard.jsx";
import RequirePerm from "./components/guards/RequirePerm.jsx";
import AccountGuard from "./components/AccountGuard.jsx";
import MaintenanceRouteGuard from "./components/guards/MaintenanceRouteGuard.jsx";
import SeoCustomizationBridge from "./components/SeoCustomizationBridge.jsx";
import { fetchPublicCurrencies } from "./api/storeCustomizationPublic.ts";
import { setStoreCurrencyCatalog } from "./utils/storeMoneyFormatters.js";
import { buildSellerWorkspacePath } from "./utils/sellerWorkspaceRoute.js";
import { seller2026PreviewRoutes } from "./routes/seller2026RouteConfig.jsx";
const StoreLayout = lazy(() => import("./components/Layout/StoreLayout.jsx"));
const StoreCartPage = lazy(() => import("./pages/store/StoreCartPage.jsx"));
const SellerLoginPage = lazy(() => import("./pages/seller/auth/SellerLoginPage.jsx"));
const SellerForgotPasswordPage = lazy(() => import("./pages/seller/auth/SellerForgotPasswordPage.jsx"));
const SellerCreateAccountPage = lazy(() => import("./pages/seller/auth/SellerCreateAccountPage.jsx"));
const SellerVerifyEmailPage = lazy(() => import("./pages/seller/auth/SellerVerifyEmailPage.jsx"));
const SellerStoreApplicationPage = lazy(() => import("./pages/seller/onboarding/SellerStoreApplicationPage.jsx"));
const Seller2026LiveAnalyticsPage = lazy(() => import("./pages/seller/workspace/Seller2026LiveAnalyticsPage.jsx"));
const StoreProductDetailPage = lazy(() => import("./pages/store/StoreProductDetailPage.jsx"));
const CheckoutPage = lazy(() => import("./pages/store/Checkout.jsx"));
const StoreLoginPage = lazy(() => import("./pages/store/StoreLoginPage.jsx"));
const StoreRegisterPage = lazy(() => import("./pages/store/StoreRegisterPage.jsx"));
const StoreForgotPasswordPage = lazy(() => import("./pages/store/StoreForgotPasswordPage.jsx"));
const StoreResetPasswordPage = lazy(() => import("./pages/store/StoreResetPasswordPage.jsx"));
const StoreCheckoutSuccessPage = lazy(() => import("./pages/store/StoreCheckoutSuccessPage.jsx"));
const StoreOrderTrackingPage = lazy(() => import("./pages/store/StoreOrderTrackingPage.jsx"));
const StoreSearchPage = lazy(() => import("./pages/store/StoreSearchPage.jsx"));
const StoreCategoriesPage2026 = lazy(() => import("./pages/store/StoreCategoriesPage2026.jsx"));
const StoreOffersPage = lazy(() => import("./pages/store/StoreOffersPage.jsx"));
const StoreAboutUsPage = lazy(() => import("./pages/store/StoreAboutUsPage.jsx"));
const StoreContactUsPage = lazy(() => import("./pages/store/StoreContactUsPage.jsx"));
const StorePrivacyPolicyPage = lazy(() => import("./pages/store/StorePrivacyPolicyPage.jsx"));
const StoreTermsAndConditionsPage = lazy(() =>
  import("./pages/store/StoreTermsAndConditionsPage.jsx")
);
const StoreRefundPolicyPage = lazy(() => import("./pages/store/StoreRefundPolicyPage.jsx"));
const StoreFaqPage = lazy(() => import("./pages/store/StoreFaqPage.jsx"));
const StoreHelpCenterPage = lazy(() => import("./pages/store/StoreHelpCenterPage.jsx"));
const StoreMicrositePage = lazy(() => import("./pages/store/StoreMicrositePage.jsx"));
const StoreMicrositeProductDetailPage = lazy(() =>
  import("./pages/store/StoreMicrositeProductDetailPage.jsx")
);
const TPPreneurHomePage = lazy(() => import("./pages/store/TPPreneurHomePage.jsx"));
const StoreWishlistPage2026 = lazy(() => import("./pages/store/StoreWishlistPage2026.jsx"));
const isProductionBuild = import.meta.env.PROD;
const AdminLayout = lazy(() => import("./components/layouts/AdminLayout.jsx"));
const AdminLoginPage = lazy(() => import("./pages/admin/AdminLoginPage.jsx"));
const AdminCreateAccountPage = lazy(() => import("./pages/admin/AdminCreateAccountPage.jsx"));
const AdminVerifyAccountPage = lazy(() => import("./pages/admin/AdminVerifyAccountPage.jsx"));
const AdminForgotPasswordPage = lazy(() => import("./pages/admin/AdminForgotPasswordPage.jsx"));
const AdminResetPasswordPage = lazy(() => import("./pages/admin/AdminResetPasswordPage.jsx"));
const AdminResendVerificationPage = lazy(() =>
  import("./pages/admin/AdminResendVerificationPage.jsx")
);
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const AdminProductsPage = lazy(() => import("./pages/admin/Products.jsx"));
const AdminProductForm = lazy(() => import("./pages/admin/ProductForm.jsx"));
const AdminProductDetailPage = lazy(() => import("./pages/admin/AdminProductDetailPage.jsx"));
const AdminProductEditPage = lazy(() => import("./pages/admin/AdminProductEditPage.jsx"));
const AdminOrdersPage = lazy(() => import("./pages/admin/Orders.jsx"));
const AdminNotificationsPage = lazy(() =>
  import("./pages/admin/AdminNotificationsPage.jsx")
);
const Customers = lazy(() => import("./pages/Customers.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));
const AdminOrderDetail = lazy(() => import("./pages/admin/OrderDetail.jsx"));
const AdminAttributesPage = lazy(() => import("./pages/admin/Attributes.jsx"));
const AdminAttributeCreatePage = lazy(() => import("./pages/admin/AdminAttributeCreatePage.jsx"));
const AdminAttributeValuesPage = lazy(() => import("./pages/admin/AttributeValues.jsx"));
const AdminAttributeValueCreatePage = lazy(() =>
  import("./pages/admin/AdminAttributeValueCreatePage.jsx")
);
const AdminCategoriesPage = lazy(() => import("./pages/admin/AdminCategoriesPage.jsx"));
const AdminCategoryCreatePage = lazy(() => import("./pages/admin/AdminCategoryCreatePage.jsx"));
const AdminCategoryEditPage = lazy(() => import("./pages/admin/AdminCategoryEditPage.jsx"));
const AdminSubCategoriesPage = lazy(() =>
  import("./pages/admin/AdminSubCategoriesPage.jsx")
);
const AdminCustomerDetailPage = lazy(() =>
  import("./pages/admin/AdminCustomerDetailPage.jsx")
);
const AdminCustomerOrdersPage = lazy(() =>
  import("./pages/admin/AdminCustomerOrdersPage.jsx")
);
const AdminCouponsPage = lazy(() => import("./pages/admin/AdminCouponsPage.jsx"));
const AdminCouponDetailPage = lazy(() => import("./pages/admin/AdminCouponDetailPage.jsx"));
const AdminCouponCreatePage = lazy(() => import("./pages/admin/AdminCouponCreatePage.jsx"));
const AdminCouponEditPage = lazy(() => import("./pages/admin/AdminCouponEditPage.jsx"));
const AdminCampaignsPage = lazy(() => import("./pages/admin/AdminCampaignsPage.jsx"));
const AdminProfilePage = lazy(() => import("./pages/admin/Profile.jsx"));
const ComingSoon = lazy(() => import("./pages/admin/ComingSoon.jsx"));
const LanguagesPage = lazy(() => import("./pages/Languages.jsx"));
const CurrenciesPage = lazy(() => import("./pages/Currencies.jsx"));
const StoreCustomizationPage = lazy(() =>
  import("./pages/admin/StoreCustomization.jsx")
);
const AdminStoreCustomizationRedirectPage = lazy(() =>
  import("./pages/admin/AdminStoreCustomizationRedirectPage.jsx")
);
const StoreSettingsPage = lazy(() => import("./pages/admin/StoreSettings.jsx"));
const AdminStoreSettingsRedirectPage = lazy(() =>
  import("./pages/admin/AdminStoreSettingsRedirectPage.jsx")
);
const AdminMaintenancePage = lazy(() =>
  import("./pages/admin/AdminMaintenancePage.jsx")
);
const AdminStaffPage = lazy(() => import("./pages/admin/Staff.jsx"));
const AdminCreateStaffPage = lazy(() =>
  import("./pages/admin/AdminCreateStaffPage.jsx")
);
const AdminAccountDetailPage = lazy(() =>
  import("./pages/admin/AdminAccountDetailPage.jsx")
);
const AdminEditAccountPage = lazy(() =>
  import("./pages/admin/AdminEditAccountPage.jsx")
);
const AdminForbiddenPage = lazy(() => import("./pages/admin/Forbidden.jsx"));
const AccountLayout = lazy(() => import("./layouts/AccountLayout.jsx"));
const AccountDashboardPage = lazy(() => import("./pages/account/AccountDashboardPage.jsx"));
const AccountOrdersPage = lazy(() => import("./pages/account/AccountOrdersPage.jsx"));
const AccountOrderDetailPage = lazy(() => import("./pages/account/AccountOrderDetailPage.jsx"));
const AccountOrderPaymentPage = lazy(() => import("./pages/account/AccountOrderPaymentPage.jsx"));
const AccountProfilePage = lazy(() => import("./pages/account/AccountProfilePage.jsx"));
const AccountMyReviewPage = lazy(() => import("./pages/account/AccountMyReviewPage.jsx"));
const AccountNotificationsPage = lazy(() =>
  import("./pages/account/AccountNotificationsPage.jsx")
);
const AccountMyAccountPage = lazy(() => import("./pages/account/AccountMyAccountPage.jsx"));
const AccountChangePasswordPage = lazy(() =>
  import("./pages/account/AccountChangePasswordPage.jsx")
);
const AccountShippingAddressPage = lazy(() =>
  import("./pages/account/AccountShippingAddressPage.jsx")
);
const AccountStoreInvitationsPage = lazy(() =>
  import("./pages/account/AccountStoreInvitationsPage.jsx")
);
const AccountLegacySellerRoutePage = lazy(() =>
  import("./pages/account/AccountLegacySellerRoutePage.jsx")
);
const AdminStorePaymentPage = lazy(() => import("./pages/admin/AdminStorePaymentPage.jsx"));
const AdminStorePaymentReviewPage = lazy(() =>
  import("./pages/admin/AdminStorePaymentReviewPage.jsx")
);
const AdminStoreProfilePage = lazy(() => import("./pages/admin/AdminStoreProfilePage.jsx"));
const AdminStoreApplicationsPage = lazy(() =>
  import("./pages/admin/AdminStoreApplicationsPage.jsx")
);
const AdminWithdrawalsPage = lazy(() => import("./pages/admin/AdminWithdrawalsPage.jsx"));
const AdminStoreApplicationDetailPage = lazy(() =>
  import("./pages/admin/AdminStoreApplicationDetailPage.jsx")
);
const AdminStoreApplicationDetailRedirectPage = lazy(() =>
  import("./pages/admin/AdminStoreApplicationDetailRedirectPage.jsx")
);
const AdminStoreKycPage = lazy(() => import("./pages/admin/AdminStoreKycPage.jsx"));
const AdminStoreKycDetailPage = lazy(() => import("./pages/admin/AdminStoreKycDetailPage.jsx"));
const SellerLayout = lazy(() => import("./layouts/SellerLayout.jsx"));
const Seller2026LiveDashboardPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveDashboardPage.jsx")
);
const Seller2026LiveLegalTaxPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveLegalTaxPage.jsx")
);
const Seller2026LiveStorefrontPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveStorefrontPage.jsx")
);
const Seller2026LiveProductsPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveProductsPage.jsx")
);
const Seller2026LiveProductDetailPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveProductDetailPage.jsx")
);
const Seller2026LiveProductEditorPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveProductEditorPage.jsx")
);
const Seller2026LiveCategoriesPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveCategoriesPage.jsx")
);
const Seller2026LiveProductReviewsPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveProductReviewsPage.jsx")
);
const Seller2026LiveAttributesPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveAttributesPage.jsx")
);
const Seller2026LiveAttributeValuesPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveAttributeValuesPage.jsx")
);
const Seller2026LiveCouponsPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveCouponsPage.jsx")
);
const Seller2026LiveOrdersPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveOrdersPage.jsx")
);
const Seller2026LiveSuborderDetailPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveSuborderDetailPage.jsx")
);
const Seller2026LivePaymentReviewPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LivePaymentReviewPage.jsx")
);
const Seller2026LivePaymentProfilePage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LivePaymentProfilePage.jsx")
);
const SellerPaymentCenterPage = lazy(() =>
  import("./pages/seller/workspace/SellerPaymentCenterPage.jsx")
);
const Seller2026LiveTeamPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveTeamPage.jsx")
);
const Seller2026LiveMemberDetailPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveMemberDetailPage.jsx")
);
const Seller2026LiveTeamAuditPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveTeamAuditPage.jsx")
);
const Seller2026LiveNotificationsPage = lazy(() =>
  import("./pages/seller/workspace/Seller2026LiveNotificationsPage.jsx")
);
const AdminPaymentAuditPage = lazy(() =>
  import("./pages/admin/AdminPaymentAuditPage.jsx")
);
const AdminDisputeCenterPage = lazy(() =>
  import("./pages/admin/AdminDisputeCenterPage.jsx")
);
const AdminPaymentAuditDetailPage = lazy(() =>
  import("./pages/admin/AdminPaymentAuditDetailPage.jsx")
);
const AdminShippingReconciliationPage = lazy(() =>
  import("./pages/admin/AdminShippingReconciliationPage.jsx")
);
const AdminStorePaymentProfilesPage = lazy(() =>
  import("./pages/admin/AdminStorePaymentProfilesPage.jsx")
);
const AdminBugReportsPage = lazy(() =>
  import("./pages/admin/AdminBugReportsPage.jsx")
);
const AdminHelpCenterPage = lazy(() =>
  import("./pages/admin/AdminHelpCenterPage.jsx")
);
const AdminHelpArticleEditorPage = lazy(() =>
  import("./pages/admin/AdminHelpArticleEditorPage.jsx")
);

function LegacyAccountOrderDetailRedirect() {
  const { id } = useParams();
  const target = id ? `/user/my-orders/${id}` : "/user/my-orders";
  return <Navigate to={target} replace />;
}

function LegacyAdminAccountDetailRedirect() {
  const { id } = useParams();
  const target = id ? `/admin/all-accounts/${id}` : "/admin/all-accounts";
  return <Navigate to={target} replace />;
}

function LegacyAdminAccountEditRedirect() {
  const { id } = useParams();
  const target = id ? `/admin/all-accounts/${id}/edit` : "/admin/all-accounts";
  return <Navigate to={target} replace />;
}

function LegacySellerStoreProfileRedirect() {
  const { storeSlug } = useParams();
  const target = storeSlug
    ? `/seller/stores/${encodeURIComponent(storeSlug)}/store-profile`
    : "/seller/stores";
  return <Navigate to={target} replace />;
}

function LegacySellerCatalogRedirect() {
  const { storeSlug } = useParams();
  const target = storeSlug
    ? `/seller/stores/${encodeURIComponent(storeSlug)}/catalog/products`
    : "/seller/stores";
  return <Navigate to={target} replace />;
}

function LegacySellerCouponsRedirect({ isCreate = false } = {}) {
  const { storeSlug } = useParams();
  const target = storeSlug
    ? `/seller/stores/${encodeURIComponent(storeSlug)}/catalog/coupons${isCreate ? "/new" : ""}`
    : "/seller/stores";
  return <Navigate to={target} replace />;
}

function LegacySellerReviewsRedirect() {
  const { storeSlug } = useParams();
  return <Navigate to={buildSellerWorkspacePath(storeSlug, "/catalog/reviews")} replace />;
}

function LegacySellerProductCreateRedirect() {
  const { storeSlug } = useParams();
  const target = storeSlug
    ? `/seller/stores/${encodeURIComponent(storeSlug)}/catalog/products/new`
    : "/seller/stores";
  return <Navigate to={target} replace />;
}

function LegacySellerProductDetailRedirect() {
  const { storeSlug, productId } = useParams();
  const target =
    storeSlug && productId
      ? `/seller/stores/${encodeURIComponent(storeSlug)}/catalog/products/${encodeURIComponent(productId)}`
      : "/seller/stores";
  return <Navigate to={target} replace />;
}

function LegacySellerProductEditRedirect() {
  const { storeSlug, productId } = useParams();
  const target =
    storeSlug && productId
      ? `/seller/stores/${encodeURIComponent(storeSlug)}/catalog/products/${encodeURIComponent(productId)}/edit`
      : "/seller/stores";
  return <Navigate to={target} replace />;
}

function LegacyAdminProductsRedirect() {
  return <Navigate to="/admin/catalog/products" replace />;
}

function LegacyAdminProductCreateRedirect() {
  return <Navigate to="/admin/catalog/products/new" replace />;
}

function LegacyAdminProductDetailRedirect() {
  const { id } = useParams();
  const target = id
    ? `/admin/catalog/products/${encodeURIComponent(id)}`
    : "/admin/catalog/products";
  return <Navigate to={target} replace />;
}

function LegacyAdminCategoriesRedirect() {
  return <Navigate to="/admin/catalog/categories" replace />;
}

function LegacyAdminCategoryByIdRedirect() {
  const { id } = useParams();
  const target = id
    ? `/admin/catalog/categories/id/${encodeURIComponent(id)}`
    : "/admin/catalog/categories";
  return <Navigate to={target} replace />;
}

function LegacyAdminCategoryByCodeRedirect() {
  const { code } = useParams();
  const target = code
    ? `/admin/catalog/categories/${encodeURIComponent(code)}`
    : "/admin/catalog/categories";
  return <Navigate to={target} replace />;
}

function LegacyAdminAttributesRedirect() {
  return <Navigate to="/admin/catalog/attributes" replace />;
}

function LegacyAdminCouponsRedirect() {
  return <Navigate to="/admin/catalog/coupons" replace />;
}

function LegacyAdminLanguagesRedirect() {
  return <Navigate to="/admin/international/languages" replace />;
}

function LegacyAdminCurrenciesRedirect() {
  return <Navigate to="/admin/international/currencies" replace />;
}

function LegacyStoreCategoryRedirect() {
  const { slug } = useParams();
  const target = slug
    ? `/search?category=${encodeURIComponent(slug)}&page=1`
    : "/shop";
  return <Navigate to={target} replace />;
}

function LegacyStoreMicrositeProductRedirect() {
  const { productSlug } = useParams();
  const target = productSlug
    ? `/product/${encodeURIComponent(productSlug)}`
    : "/shop";
  return <Navigate to={target} replace />;
}

function LegacyHelpHomeRedirect() {
  const location = useLocation();
  return <Navigate to={`/help-center${location.search || ""}`} replace />;
}

function LegacyHelpCategoryRedirect() {
  const { slug } = useParams();
  const location = useLocation();
  const target = slug
    ? `/help-center/category/${encodeURIComponent(slug)}${location.search || ""}`
    : `/help-center${location.search || ""}`;
  return <Navigate to={target} replace />;
}

function LegacyHelpArticleRedirect() {
  const { slug } = useParams();
  const location = useLocation();
  const target = slug
    ? `/help-center/article/${encodeURIComponent(slug)}${location.search || ""}`
    : `/help-center${location.search || ""}`;
  return <Navigate to={target} replace />;
}

function ScrollToTopOnRouteChange() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname, location.search, location.hash]);

  return null;
}

export default function App() {
  useEffect(() => {
    fetchPublicCurrencies()
      .then((res) => {
        if (Array.isArray(res?.data)) {
          setStoreCurrencyCatalog(res.data);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <ScrollToTopOnRouteChange />
      <SeoCustomizationBridge />
      <Suspense
        fallback={
          <div className="p-6 text-sm text-slate-500">Loading...</div>
        }
      >
        <Routes>
          <Route
            path="/demo/tppreneurs"
            element={
              isProductionBuild ? (
                <Navigate to="/" replace />
              ) : (
                <TPPreneurHomePage />
              )
            }
          />
          <Route element={<MaintenanceRouteGuard scope="client" />}>
            <Route path="/help-center" element={<StoreHelpCenterPage mode="home" />} />
            <Route path="/help-center/category/:slug" element={<StoreHelpCenterPage mode="category" />} />
            <Route path="/help-center/article/:slug" element={<StoreHelpCenterPage mode="article" />} />
            <Route path="/help-center/kategori/:slug" element={<LegacyHelpCategoryRedirect />} />
            <Route path="/help-center/artikel/:slug" element={<LegacyHelpArticleRedirect />} />
            <Route path="/bantuan" element={<LegacyHelpHomeRedirect />} />
            <Route path="/bantuan/kategori/:slug" element={<LegacyHelpCategoryRedirect />} />
            <Route path="/bantuan/artikel/:slug" element={<LegacyHelpArticleRedirect />} />
            <Route path="/pusat-bantuan" element={<LegacyHelpHomeRedirect />} />
            <Route path="/help" element={<LegacyHelpHomeRedirect />} />
            <Route path="/help/category/:slug" element={<LegacyHelpCategoryRedirect />} />
            <Route path="/help/article/:slug" element={<LegacyHelpArticleRedirect />} />
            <Route
              path="/store/:slug/products/:productSlug"
              element={<LegacyStoreMicrositeProductRedirect />}
            />
            <Route path="/store/:slug" element={<StoreMicrositePage />} />
            <Route path="/" element={<StoreLayout />}>
            <Route index element={<TPPreneurHomePage />} />
            <Route path="shop" element={<StoreSearchPage />} />
            <Route path="search" element={<StoreSearchPage />} />
            <Route path="categories" element={<StoreCategoriesPage2026 />} />
            <Route path="wishlist" element={<StoreWishlistPage2026 />} />
            <Route path="category" element={<LegacyStoreCategoryRedirect />} />
            <Route path="category/:slug" element={<LegacyStoreCategoryRedirect />} />
            <Route path="product/:slug" element={<StoreProductDetailPage />} />
            <Route path="cart" element={<StoreCartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="order/tracking/:ref" element={<StoreOrderTrackingPage />} />
            <Route path="order/tracking" element={<StoreOrderTrackingPage />} />
            <Route path="order/:ref" element={<StoreOrderTrackingPage />} />
            <Route element={<AccountGuard />}>
              <Route path="checkout/success" element={<StoreCheckoutSuccessPage />} />
            </Route>
            <Route path="about-us" element={<StoreAboutUsPage />} />
            <Route path="privacy-policy" element={<StorePrivacyPolicyPage />} />
            <Route path="kebijakan-privasi" element={<StorePrivacyPolicyPage />} />
            <Route path="faq" element={<StoreFaqPage />} />
            <Route path="faqs" element={<StoreFaqPage />} />
            <Route path="terms" element={<StoreTermsAndConditionsPage />} />
            <Route
              path="terms-and-conditions"
              element={<StoreTermsAndConditionsPage />}
            />
            <Route path="syarat-ketentuan" element={<StoreTermsAndConditionsPage />} />
            <Route path="refund-policy" element={<StoreRefundPolicyPage />} />
            <Route path="refund" element={<StoreRefundPolicyPage />} />
            <Route path="kebijakan-refund" element={<StoreRefundPolicyPage />} />
            <Route path="contact-us" element={<StoreContactUsPage />} />
            <Route path="offers" element={<StoreOffersPage />} />
            <Route path="flash-sale" element={<StoreOffersPage />} />
            <Route path="about" element={<Navigate to="/about-us" replace />} />
            <Route path="contact" element={<Navigate to="/contact-us" replace />} />
            <Route path="kontak" element={<Navigate to="/contact-us" replace />} />
            <Route path="auth/login" element={<StoreLoginPage />} />
            <Route path="auth/register" element={<StoreRegisterPage />} />
            <Route path="auth/forgot-password" element={<StoreForgotPasswordPage />} />
            <Route path="auth/reset-password" element={<StoreResetPasswordPage />} />
            <Route path="my-orders" element={<Navigate to="/user/my-orders" replace />} />

            <Route path="user" element={<AccountGuard />}>
              <Route element={<AccountLayout />}>
                <Route index element={<Navigate to="/user/overview" replace />} />
                <Route path="overview" element={<AccountDashboardPage />} />
                <Route path="dashboard" element={<Navigate to="/user/overview" replace />} />
                <Route path="my-orders" element={<AccountOrdersPage />} />
                <Route path="my-orders/:id" element={<AccountOrderDetailPage />} />
                <Route path="my-orders/:id/payment" element={<AccountOrderPaymentPage />} />
                <Route path="notifications" element={<AccountNotificationsPage />} />
                <Route path="my-reviews" element={<AccountMyReviewPage />} />
                <Route path="my-account" element={<AccountMyAccountPage />} />
                <Route path="shipping-address" element={<AccountShippingAddressPage />} />
                <Route
                  path="store-payment-profile"
                  element={<AccountLegacySellerRoutePage lane="paymentProfile" />}
                />
                <Route
                  path="store-payment-review"
                  element={<AccountLegacySellerRoutePage lane="paymentReview" />}
                />
                <Route path="store-invitations" element={<AccountStoreInvitationsPage />} />
                <Route
                  path="store-application"
                  element={<Navigate to="/seller/store-application" replace />}
                />
                <Route path="update-profile" element={<AccountProfilePage />} />
                <Route path="change-password" element={<AccountChangePasswordPage />} />
              </Route>
            </Route>

            <Route path="account" element={<Navigate to="/user/overview" replace />} />
            <Route path="account/overview" element={<Navigate to="/user/overview" replace />} />
            <Route path="account/dashboard" element={<Navigate to="/user/overview" replace />} />
            <Route path="account/orders" element={<Navigate to="/user/my-orders" replace />} />
            <Route path="account/orders/:id" element={<LegacyAccountOrderDetailRedirect />} />
            <Route
              path="account/my-review"
              element={<Navigate to="/user/my-reviews" replace />}
            />
            <Route
              path="account/profile"
              element={<Navigate to="/user/update-profile" replace />}
            />
            <Route
              path="account/store-invitations"
              element={<Navigate to="/user/store-invitations" replace />}
            />
          </Route>
          </Route>

          <Route element={<MaintenanceRouteGuard scope="seller" />}>
            {seller2026PreviewRoutes}
          </Route>

          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/create-account" element={<AdminCreateAccountPage />} />
          <Route path="/admin/verify-account" element={<AdminVerifyAccountPage />} />
          <Route path="/admin/resend-verification" element={<AdminResendVerificationPage />} />
          <Route path="/admin/forgot-password" element={<AdminForgotPasswordPage />} />
          <Route path="/admin/reset-password" element={<AdminResetPasswordPage />} />
          <Route path="/admin/forbidden" element={<AdminForbiddenPage />} />
          <Route element={<MaintenanceRouteGuard scope="seller" />}>
          <Route path="/seller" element={<Navigate to="/seller/login" replace />} />
          <Route path="/seller/login" element={<SellerLoginPage />} />
          <Route path="/seller/create-account" element={<SellerCreateAccountPage />} />
          <Route path="/seller/verify-email" element={<SellerVerifyEmailPage />} />
          <Route path="/seller/store-application" element={<SellerStoreApplicationPage />} />
          <Route
            path="/seller/forgot-password"
            element={<SellerForgotPasswordPage />}
          />
          <Route
            path="/seller/stores/:storeSlug/profile"
            element={<LegacySellerStoreProfileRedirect />}
          />
          <Route
            path="/seller/stores/:storeSlug/catalog"
            element={<LegacySellerCatalogRedirect />}
          />
          <Route
            path="/seller/stores/:storeSlug/catalog/new"
            element={<LegacySellerProductCreateRedirect />}
          />
          <Route
            path="/seller/stores/:storeSlug/catalog/:productId/edit"
            element={<LegacySellerProductEditRedirect />}
          />
          <Route
            path="/seller/stores/:storeSlug/catalog/:productId"
            element={<LegacySellerProductDetailRedirect />}
          />
          <Route
            path="/seller/stores/:storeSlug/coupons"
            element={<LegacySellerCouponsRedirect />}
          />
          <Route
            path="/seller/stores/:storeSlug/coupons/new"
            element={<LegacySellerCouponsRedirect isCreate={true} />}
          />
          <Route path="/seller/stores/:storeSlug" element={<SellerLayout />}>
            <Route index element={<Seller2026LiveDashboardPage />} />
            <Route path="dashboard" element={<Seller2026LiveDashboardPage />} />
            <Route path="store-profile" element={<Seller2026LiveStorefrontPage />} />
            <Route path="legal-tax" element={<Seller2026LiveLegalTaxPage />} />
            <Route path="microsite-preview" element={<Seller2026LiveStorefrontPage />} />
            <Route path="analytics" element={<Seller2026LiveAnalyticsPage />} />
            <Route path="team" element={<Seller2026LiveTeamPage />} />
            <Route path="team/audit" element={<Seller2026LiveTeamAuditPage />} />
            <Route path="team/:memberId" element={<Seller2026LiveMemberDetailPage />} />
            <Route path="notifications" element={<Seller2026LiveNotificationsPage />} />
            <Route path="catalog" element={<LegacySellerCatalogRedirect />} />
            <Route path="catalog/new" element={<LegacySellerProductCreateRedirect />} />
            <Route path="catalog/products" element={<Seller2026LiveProductsPage />} />
            <Route path="catalog/categories" element={<Seller2026LiveCategoriesPage />} />
            <Route path="catalog/categories/new" element={<Seller2026LiveCategoriesPage initialCreateOpen={true} />} />
            <Route path="catalog/attributes" element={<Seller2026LiveAttributesPage />} />
            <Route path="catalog/attributes/new" element={<Seller2026LiveAttributesPage initialCreateOpen={true} />} />
            <Route path="catalog/attributes/:attributeId/values" element={<Seller2026LiveAttributeValuesPage />} />
            <Route path="catalog/reviews" element={<Seller2026LiveProductReviewsPage />} />
            <Route path="catalog/products/new" element={<Seller2026LiveProductEditorPage mode="create" />} />
            <Route path="catalog/:productId/edit" element={<LegacySellerProductEditRedirect />} />
            <Route path="catalog/products/:productId/edit" element={<Seller2026LiveProductEditorPage mode="edit" />} />
            <Route path="catalog/products/reviews" element={<LegacySellerReviewsRedirect />} />
            <Route path="catalog/products/:productId" element={<Seller2026LiveProductDetailPage />} />
            <Route path="catalog/:productId" element={<LegacySellerProductDetailRedirect />} />
            <Route path="orders" element={<Seller2026LiveOrdersPage />} />
            <Route path="orders/:suborderId" element={<Seller2026LiveSuborderDetailPage />} />
            <Route path="payment-review" element={<Seller2026LivePaymentReviewPage />} />
            <Route path="payment-setup" element={<Seller2026LivePaymentProfilePage />} />
            <Route path="payment-profile" element={<Navigate to="../payment-setup" replace />} />
            <Route path="payment-center" element={<SellerPaymentCenterPage productionMode={true} />} />
            <Route path="withdrawals" element={<SellerPaymentCenterPage productionMode={true} />} />
            <Route path="coupons" element={<LegacySellerCouponsRedirect />} />
            <Route path="coupons/new" element={<LegacySellerCouponsRedirect isCreate={true} />} />
            <Route path="catalog/coupons" element={<Seller2026LiveCouponsPage />} />
            <Route path="catalog/coupons/new" element={<Seller2026LiveCouponsPage initialCreateOpen={true} />} />
          </Route>
          </Route>
          <Route path="/admin" element={<AdminGuard />}>
            <Route element={<AdminLayout />}>
              <Route
                index
                element={
                  <RequirePerm perm="DASHBOARD_VIEW">
                    <Dashboard />
                  </RequirePerm>
                }
              />
              <Route
                path="dashboard"
                element={
                  <RequirePerm perm="DASHBOARD_VIEW">
                    <Dashboard />
                  </RequirePerm>
                }
              />
              <Route
                path="products"
                element={<LegacyAdminProductsRedirect />}
              />
              <Route
                path="products/new"
                element={<LegacyAdminProductCreateRedirect />}
              />
              <Route
                path="products/:id"
                element={<LegacyAdminProductDetailRedirect />}
              />
              <Route
                path="catalog/products"
                element={
                  <RequirePerm perm="PRODUCTS_VIEW">
                    <AdminProductsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/products/new"
                element={
                  <RequirePerm perm="PRODUCTS_CREATE">
                    <AdminProductForm />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/products/:id"
                element={
                  <RequirePerm perm="PRODUCTS_VIEW">
                    <AdminProductDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/products/:id/edit"
                element={
                  <RequirePerm perm="PRODUCTS_UPDATE">
                    <AdminProductEditPage />
                  </RequirePerm>
                }
              />
              <Route
                path="orders"
                element={
                  <RequirePerm perm="ORDERS_VIEW">
                    <AdminOrdersPage />
                  </RequirePerm>
                }
              />
              <Route
                path="notifications"
                element={
                  <RequirePerm perm="DASHBOARD_VIEW">
                    <AdminNotificationsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="orders/:invoiceNo"
                element={
                  <RequirePerm perm="ORDERS_VIEW">
                    <AdminOrderDetail />
                  </RequirePerm>
                }
              />
              <Route
                path="customers"
                element={
                  <RequirePerm perm="CUSTOMERS_VIEW">
                    <Customers />
                  </RequirePerm>
                }
              />
              <Route
                path="customers/:id"
                element={
                  <RequirePerm perm="CUSTOMERS_VIEW">
                    <AdminCustomerDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="customer-orders/:id"
                element={
                  <RequirePerm perm="CUSTOMERS_VIEW">
                    <AdminCustomerOrdersPage />
                  </RequirePerm>
                }
              />
              <Route
                path="categories/id/:id"
                element={<LegacyAdminCategoryByIdRedirect />}
              />
              <Route
                path="categories/:code"
                element={<LegacyAdminCategoryByCodeRedirect />}
              />
              <Route
                path="categories"
                element={<LegacyAdminCategoriesRedirect />}
              />
              <Route
                path="catalog/categories/new"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminCategoryCreatePage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/categories/:id/edit"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminCategoryEditPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/categories/:id/:slug/edit"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminCategoryEditPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/categories/:id/:slug/subcategories"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminSubCategoriesPage resolveMode="hybrid" />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/categories/id/:id"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminSubCategoriesPage resolveMode="id" />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/categories/:code"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminSubCategoriesPage resolveMode="code" />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/categories"
                element={
                  <RequirePerm perm="CATEGORIES_CRUD">
                    <AdminCategoriesPage />
                  </RequirePerm>
                }
              />
              <Route
                path="coupons"
                element={<LegacyAdminCouponsRedirect />}
              />
              <Route
                path="catalog/coupons"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCouponsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/flash-sale"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCampaignsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/campaigns"
                element={<Navigate to="/admin/catalog/flash-sale" replace />}
              />
              <Route
                path="campaigns"
                element={<Navigate to="/admin/catalog/flash-sale" replace />}
              />
              <Route
                path="catalog/coupons/new"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCouponCreatePage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/coupons/:couponId/:scopeKey"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCouponDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/coupons/:couponId/edit"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCouponEditPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/coupons/:couponId/:scopeKey/edit"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCouponEditPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/coupon"
                element={
                  <RequirePerm perm="COUPONS_CRUD">
                    <AdminCouponsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="attributes"
                element={<LegacyAdminAttributesRedirect />}
              />
              <Route
                path="catalog/attributes"
                element={
                  <RequirePerm perm="ATTRIBUTES_CRUD">
                    <AdminAttributesPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/attributes/new"
                element={
                  <RequirePerm perm="ATTRIBUTES_CRUD">
                    <AdminAttributeCreatePage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/attributes/:attributeId/values"
                element={
                  <RequirePerm perm="ATTRIBUTES_CRUD">
                    <AdminAttributeValuesPage />
                  </RequirePerm>
                }
              />
              <Route
                path="catalog/attributes/:attributeId/values/new"
                element={
                  <RequirePerm perm="ATTRIBUTES_CRUD">
                    <AdminAttributeValueCreatePage />
                  </RequirePerm>
                }
              />
              <Route
                path="all-accounts"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <AdminStaffPage />
                  </RequirePerm>
                }
              />
              <Route
                path="all-accounts/:id"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <AdminAccountDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="accounts/:id"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <LegacyAdminAccountDetailRedirect />
                  </RequirePerm>
                }
              />
              <Route
                path="all-accounts/:id/edit"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <AdminEditAccountPage />
                  </RequirePerm>
                }
              />
              <Route
                path="accounts/:id/edit"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <LegacyAdminAccountEditRedirect />
                  </RequirePerm>
                }
              />
              <Route
                path="all-accounts/create"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <AdminCreateStaffPage />
                  </RequirePerm>
                }
              />
              <Route
                path="accounts/create"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <Navigate to="/admin/all-accounts/create" replace />
                  </RequirePerm>
                }
              />
              <Route
                path="staff"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <Navigate to="/admin/all-accounts" replace />
                  </RequirePerm>
                }
              />
              <Route
                path="our-staff"
                element={
                  <RequirePerm perm="STAFF_MANAGE">
                    <Navigate to="/admin/all-accounts" replace />
                  </RequirePerm>
                }
              />
              <Route
                path="languages"
                element={<LegacyAdminLanguagesRedirect />}
              />
              <Route
                path="international/languages"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <LanguagesPage />
                  </RequirePerm>
                }
              />
              <Route
                path="currencies"
                element={<LegacyAdminCurrenciesRedirect />}
              />
              <Route
                path="international/currencies"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <CurrenciesPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/store-profile"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStoreProfilePage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/store-payment"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStorePaymentPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/payment-review"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStorePaymentReviewPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/payment-audit"
                element={
                  <RequirePerm perm="DASHBOARD_VIEW">
                    <AdminPaymentAuditPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/returns"
                element={
                  <RequirePerm perm="ORDERS_VIEW">
                    <AdminDisputeCenterPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/payment-audit/:orderId"
                element={
                  <RequirePerm perm="DASHBOARD_VIEW">
                    <AdminPaymentAuditDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/store-applications"
                element={
                  <RequirePerm perm="STORE_APPLICATIONS_REVIEW">
                    <Navigate to="/admin/store/applications" replace />
                  </RequirePerm>
                }
              />
              <Route
                path="withdrawals"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminWithdrawalsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/store-applications/:id"
                element={
                  <RequirePerm perm="STORE_APPLICATIONS_REVIEW">
                    <AdminStoreApplicationDetailRedirectPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/kyc-audit"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStoreKycPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/kyc-audit/:id"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStoreKycDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="admin-profile"
                element={<AdminProfilePage />}
              />
              <Route
                path="online-store/shipping-reconciliation"
                element={
                  <RequirePerm perm="DASHBOARD_VIEW">
                    <AdminShippingReconciliationPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store/customization"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <StoreCustomizationPage />
                  </RequirePerm>
                }
              />
              <Route
                path="customization"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <StoreCustomizationPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store-customization"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStoreCustomizationRedirectPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store/store-settings"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <StoreSettingsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store/maintenance"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminMaintenancePage />
                  </RequirePerm>
                }
              />
              <Route
                path="maintenance"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <Navigate to="/admin/store/maintenance" replace />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/store-settings"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStoreSettingsRedirectPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store/payment-profiles"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStorePaymentProfilesPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store/applications"
                element={
                  <RequirePerm perm="STORE_APPLICATIONS_REVIEW">
                    <AdminStoreApplicationsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="online-store/store-applications"
                element={
                  <RequirePerm perm="STORE_APPLICATIONS_REVIEW">
                    <Navigate to="/admin/store/applications" replace />
                  </RequirePerm>
                }
              />
              <Route
                path="store-applications/:applicationId"
                element={
                  <RequirePerm perm="STORE_APPLICATIONS_REVIEW">
                    <AdminStoreApplicationDetailRedirectPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store/applications/:applicationId"
                element={
                  <RequirePerm perm="STORE_APPLICATIONS_REVIEW">
                    <AdminStoreApplicationDetailPage />
                  </RequirePerm>
                }
              />
              <Route
                path="store-settings"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminStoreSettingsRedirectPage />
                  </RequirePerm>
                }
              />
              <Route
                path="settings"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <Settings />
                  </RequirePerm>
                }
              />
              <Route
                path="bug-reports"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminBugReportsPage />
                  </RequirePerm>
                }
              />
              <Route
                path="help-center"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminHelpCenterPage />
                  </RequirePerm>
                }
              />
              <Route
                path="help-center/articles/new"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminHelpArticleEditorPage />
                  </RequirePerm>
                }
              />
              <Route
                path="help-center/articles/:id/edit"
                element={
                  <RequirePerm perm="SETTINGS_MANAGE">
                    <AdminHelpArticleEditorPage />
                  </RequirePerm>
                }
              />
              <Route path="profile" element={<AdminProfilePage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
