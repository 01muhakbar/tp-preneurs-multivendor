import assert from "node:assert/strict";
import {
  buildAccountOrderInvoiceModel,
  validateInvoiceModelForRender,
} from "../../../client/src/pages/account/invoice/accountOrderInvoiceAdapter.js";
import {
  buildShippingLabelViewModel,
  validateShippingLabelForRender,
} from "../../../client/src/features/sellerWorkspace2026/orders/print/sellerShippingLabelPdf.js";
import { buildAdminOrderAuditReportModel } from "../../../client/src/components/admin/orders/adminOrderAuditReportPdf.js";

console.log("=== [1] Testing Seller Paid Invoice #148 (Object status, Rp 0 guard, fixture email, recipient name) ===");
const sellerPaidInvoice = buildAccountOrderInvoiceModel({
  order: {
    id: 148,
    invoiceNo: "TP-261111-0148",
    storeName: "Crochet Manz",
    storeLocation: "Makassar, Sulawesi Selatan",
    storePhone: "085248221106",
    // Simulate accidental object status pass-through to verify defense-in-depth
    status: { code: "UNFULFILLED", label: "To Pack" },
    paymentStatus: { code: "PAID", label: "Paid" },
    paymentMethod: "Duitku - BNI VA",
    paymentMethodLabel: "Duitku - BNI VA",
    createdAt: "2026-11-11T15:20:00.000Z",
    paidAt: "2026-11-11T15:21:00.000Z",
    recipientName: "Muhammad Akbar Akhmad",
    customerName: "Super Client",
    customerEmail: "superclient@local.dev",
    customerPhone: "081527605571",
    customerAddress: "BTN Pao-Pao Permai Blok F7, 15, Somba Opu, Kabupaten Gowa, Sulawesi Selatan, 92114",
    subtotalAmount: 0, // intentionally 0 to verify arithmetic guardrail
    shippingAmount: 0,
    totalAmount: 0, // intentionally 0 to verify arithmetic guardrail
    courierCode: "TP LOGISTICS",
    courierService: "STANDARD",
    shipmentRef: "TP-261111-0148-S01",
    shipByDeadline: "2026-11-13T15:20:00.000Z",
    groups: [
      {
        storeName: "Crochet Manz",
        totalAmount: 15000,
        items: [
          {
            id: 1,
            productName: "Crochet Manz",
            sku: "CM-CROCHET-MANZ",
            variantLabel: "Standard",
            qty: 1,
            price: 15000,
            lineTotal: 0, // intentionally 0 to verify line guardrail
          },
        ],
      },
    ],
  },
  isIndo: false,
});

assert.equal(validateInvoiceModelForRender(sellerPaidInvoice), true);
assert.equal(sellerPaidInvoice.meta.documentTitle, "OFFICIAL INVOICE");
assert.equal(sellerPaidInvoice.labels.docTitlePackingSlip, "PACKING SLIP");
assert.equal(sellerPaidInvoice.payment.statusLabel, "Paid");
assert.equal(sellerPaidInvoice.payment.method, "Duitku - BNI VA");
assert.equal(sellerPaidInvoice.primaryStoreName, "Crochet Manz");
assert.equal(sellerPaidInvoice.merchant.location, "Makassar, Sulawesi Selatan");
assert.equal(sellerPaidInvoice.merchant.phone, "085248221106");
assert.equal(sellerPaidInvoice.customer.name, "Muhammad Akbar Akhmad");
assert.equal(sellerPaidInvoice.customer.email, ""); // *@local.dev stripped
assert.equal(sellerPaidInvoice.shipment.courier, "TP LOGISTICS - STANDARD");
assert.equal(sellerPaidInvoice.shipment.shipmentRef, "TP-261111-0148-S01");
assert.ok(sellerPaidInvoice.shipment.shipBy.includes("2026"));
assert.equal(sellerPaidInvoice.items[0].sku, "CM-CROCHET-MANZ");
assert.equal(sellerPaidInvoice.items[0].totalRaw, 15000);
assert.equal(sellerPaidInvoice.payment.subtotalRaw, 15000);
assert.equal(sellerPaidInvoice.payment.totalRaw, 15000);
assert.equal(sellerPaidInvoice.payment.hasShipping, true);
assert.equal(/\b(AM|PM)\b/i.test(sellerPaidInvoice.meta.invoiceDate), false);
assert.ok(/(WIB|WITA|WIT|UTC)/i.test(sellerPaidInvoice.meta.invoiceDate));
console.log("PASS: Seller Paid Invoice #148 normalized cleanly (recipient synced, SKU, Shipment Details, 24h TZ, merchant info).");

console.log("=== [2] Testing Cancelled iPaymu BAG VA Order #176 ===");
const cancelledInvoice = buildAccountOrderInvoiceModel({
  order: {
    id: 176,
    invoiceNo: "TP-261226-0176",
    storeName: "Kreasi Singkong",
    status: "cancelled",
    paymentStatus: "CANCELLED",
    paymentMethodLabel: "iPaymu - BAG VA",
    gatewayTransactionRef: "TP-261226-0176", // same as orderNo -> must be suppressed
    createdAt: "2026-12-26T07:44:00.000Z",
    updatedAt: "2026-12-26T07:48:00.000Z",
    customerName: "Muhammad Akbar Akhmad",
    customerEmail: "01muhakbar@gmail.com",
    customerPhone: "081527605571",
    customerAddress: "BTN Pao-Pao Permai -, Somba Opu, Kabupaten Gowa, Sulawesi Selatan, 90224",
    subtotalAmount: 10000,
    shippingAmount: 18000,
    totalAmount: 28000,
    items: [{ id: 1, productName: "Kreasi Singkong", qty: 1, price: 10000, lineTotal: 10000 }],
  },
  isIndo: false,
});
assert.equal(validateInvoiceModelForRender(cancelledInvoice), true);
assert.equal(cancelledInvoice.meta.documentTitle, "CANCELLATION RECEIPT");
assert.equal(cancelledInvoice.payment.statusCode, "UNPAID_NO_CHARGE");
assert.equal(cancelledInvoice.payment.gatewayReference, "");
assert.equal(cancelledInvoice.customer.email, "01muhakbar@gmail.com");
console.log("PASS: Cancelled iPaymu Invoice #176 verified.");

console.log("=== [3] Testing Negative Guardrail Gate (Invoice) ===");
assert.throws(
  () =>
    validateInvoiceModelForRender({
      ...sellerPaidInvoice,
      payment: { ...sellerPaidInvoice.payment, statusLabel: "[Object Object]" },
    }),
  /raw serialized object/i
);
assert.throws(
  () =>
    validateInvoiceModelForRender({
      ...sellerPaidInvoice,
      customer: { ...sellerPaidInvoice.customer, email: "superclient@local.dev" },
    }),
  /Fixture email detected/i
);
console.log("PASS: Negative Invoice guardrail gates reject broken models.");

console.log("=== [4] Testing Thermal Shipping Label #148 (No STANDARD • STANDARD, no STORE-IDEMP) ===");
const labelVm = buildShippingLabelViewModel(
  {
    courier: { name: "STANDARD", service: "STANDARD" },
    serviceLabel: "STANDARD",
    order: {
      orderNumber: "TP-261111-0148",
      suborderNumber: "TP-261111-0148-S01",
      cod: false,
    },
    shipment: {
      pickupCode: "TP0154",
      barcodeValue: "TP-261111-0148-S01",
      qrValue: "https://tppreneurs.com/order/tracking/TP-261111-0148",
      shipByDeadline: "2026-11-13T15:20:00.000Z",
      shipBySource: "SLA_COMPUTED",
    },
    recipient: {
      name: "Muhammad Akbar Akhmad",
      phone: "081527605571",
      address: "BTN Pao-Pao Permai Blok F7, 15, Somba Opu, Kabupaten Gowa, Sulawesi Selatan, 92114",
      city: "Kabupaten Gowa",
      district: "Somba Opu",
      postalCode: "92114",
    },
    sender: {
      name: "Muh. Azman",
      phone: "085248221106",
      address: "JL. Tamalate 1 Tidung, Makassar, 90222",
    },
    package: { weightLabel: "1 kg", totalPhysicalItems: 1 },
    items: [{ id: 1, productName: "Crochet Manz", sku: "CM-CROCHET-MANZ", variantLabel: null, qty: 1 }],
  },
  false
);
assert.equal(validateShippingLabelForRender(labelVm), true);
assert.equal(labelVm.courierHeaderLine, "TP LOGISTICS • STANDARD");
assert.equal(labelVm.routeDistrictLine, "SOMBA OPU • 92114");
assert.equal(labelVm.showVariantCol, false);
assert.throws(
  () =>
    validateShippingLabelForRender({
      ...labelVm,
      barcodeValue: "STORE-IDEMP-B5F2A9FE7BD5AB9C2DAB9504-S01",
    }),
  /idempotency key/i
);
console.log("PASS: Thermal Shipping Label #148 guardrail verified.");

console.log("=== [5] Testing Direct Pay Admin Invoice #168 (Log sanitization, Rp 147 Unique Code, GRABEXPRESS, PaidAt, Admin Copy) ===");
const directPayAdminInvoice = buildAccountOrderInvoiceModel({
  order: {
    id: 168,
    invoiceNo: "TP-261210-0168",
    storeName: "Kreasi Singkong",
    status: "processing",
    paymentStatus: "PAID",
    paymentMethod: "PLATFORM_DIRECT",
    // Simulate legacy un-sanitized bridge note to prove defense-in-depth sanitization
    paymentMethodLabel:
      "Direct Pay - Pelunasan otomatis via Self-Hosted Bridge (gmail-apps-script-24x7, Rp 28.147).",
    gatewayTransactionRef: "DIR-TP-261210-0168-32EG",
    createdAt: "2026-12-10T08:39:00.000Z",
    paidAt: "2026-12-10T08:41:00.000Z",
    customerName: "Muhammad Akbar Akhmad",
    customerPhone: "081527605571",
    customerAddress: "BTN Pao-Pao Permai Blok F7, 15, Somba Opu, Kabupaten Gowa, Sulawesi Selatan, 92114",
    subtotalAmount: 10000,
    shippingAmount: 18000,
    totalAmount: 28000,
    uniqueCodeAmount: 147,
    paidAmount: 28147,
    shipments: [{ courierCode: "GRAB", courierService: "SAMEDAY" }],
    items: [
      {
        id: 1,
        productName: "Kreasi Singkong",
        sku: "RN-KREASI-SINGKONG",
        qty: 1,
        price: 10000,
        lineTotal: 10000,
      },
    ],
  },
  isIndo: false,
  generatedContext: "admin",
});
assert.equal(validateInvoiceModelForRender(directPayAdminInvoice), true);
assert.equal(directPayAdminInvoice.payment.method, "Direct Pay (Auto-Verified)");
assert.equal(directPayAdminInvoice.payment.hasUniqueCode, true);
assert.equal(directPayAdminInvoice.payment.uniqueCodeRaw, 147);
assert.equal(directPayAdminInvoice.payment.totalRaw, 28147);
assert.equal(directPayAdminInvoice.shipment.courier, "GRABEXPRESS - SAMEDAY");
assert.ok(directPayAdminInvoice.meta.paymentDate.length > 0);
assert.ok(directPayAdminInvoice.meta.adminCopyStamp.startsWith("Generated via Admin Panel"));
assert.throws(
  () =>
    validateInvoiceModelForRender({
      ...directPayAdminInvoice,
      payment: {
        ...directPayAdminInvoice.payment,
        method: "Direct Pay - Self-Hosted Bridge (gmail-apps-script-24x7)",
      },
    }),
  /Internal bridge log leaked/i
);
console.log("PASS: Direct Pay Admin Invoice #168 sanitized, reconciled (Rp 28.147), and courier-synced!");

console.log("=== [6] Testing Admin Audit & Reconciliation Report #168 ===");
const auditReport168 = buildAdminOrderAuditReportModel({
  order: {
    id: 168,
    invoiceNo: "STORE-IDEMP-CA61F6EC3351BF94DA769888",
    checkoutMode: "SINGLE_STORE",
    status: "processing",
    paymentStatus: "PAID",
    paymentMethod: "PLATFORM_DIRECT",
    paymentMethodLabel:
      "Direct Pay - Pelunasan otomatis via Self-Hosted Bridge (gmail-apps-script-24x7, Rp 28.147).",
    collectionRail: "PLATFORM_DIRECT",
    claimState: "PAID",
    attemptStatus: "PAID",
    callbackState: "NONE",
    gatewayTransactionRef: "DIR-TP-261210-0168-32EG",
    createdAt: "2026-12-10T08:39:00.000Z",
    paidAt: "2026-12-10T08:41:00.000Z",
    updatedAt: "2026-12-10T08:42:00.000Z",
    customerName: "Muhammad Akbar Akhmad",
    customerEmail: "superclient@local.dev",
    customerPhone: "081527605571",
    customerAddress: "BTN Pao-Pao Permai Blok F7, 15, Somba Opu, Kabupaten Gowa, Sulawesi Selatan, 92114",
    subtotal: 10000,
    shipping: 18000,
    serviceFeeAmount: 0,
    totalAmount: 28000,
    uniqueCodeAmount: 147,
    paidAmount: 28147,
    packageWeight: 1,
    shippingDetails: { courier: "GRAB", service: "SAMEDAY", trackingNumber: "" },
    groups: [
      {
        suborderId: 168,
        suborderNumber: "TP-261210-0168-S01",
        storeName: "Kreasi Singkong",
        paymentStatus: "PAID",
        fulfillmentStatus: "UNFULFILLED",
        courierCode: "GRAB",
        courierService: "SAMEDAY",
        trackingEvents: [],
        totalAmount: 28000,
        items: [
          {
            productName: "Kreasi Singkong",
            storeName: "Kreasi Singkong",
            sku: "RN-KREASI-SINGKONG",
            qty: 1,
            price: 10000,
            lineTotal: 10000,
          },
        ],
      },
    ],
  },
  isIndo: false,
  generatedBy: "Super Admin (Admin #1)",
});
assert.equal(auditReport168.paymentAudit.methodLabel, "Direct Pay (Auto-Verified)");
assert.equal(auditReport168.paymentAudit.collectionRail, "Platform Direct");
assert.equal(auditReport168.checkoutMode, "Single Store");
assert.equal(auditReport168.suborders[0].fulfillmentStatus, "Unfulfilled (To Pack)");
assert.equal(auditReport168.items[0].storeName, ""); // deduped when identical to product name
assert.equal(auditReport168.financials.uniqueCodeRaw, 147);
assert.equal(auditReport168.financials.actualSettledRaw, 28147);
assert.equal(auditReport168.logistics.courier, "GRABEXPRESS — SAMEDAY");
assert.equal(auditReport168.logistics.trackingNumber, "— (Not assigned yet)");
assert.equal(auditReport168.generatedBy, "Super Admin (Admin #1)");
assert.equal(auditReport168.customer.isTestEmail, true);
assert.equal(/\b(AM|PM)\b/i.test(auditReport168.createdAt), false);
assert.ok(/(WIB|WITA|WIT|UTC)/i.test(auditReport168.createdAt));
assert.ok(auditReport168.paidAt && /(WIB|WITA|WIT|UTC)/i.test(auditReport168.paidAt));
console.log("PASS: Admin Audit & Reconciliation Report #168 verified!");
console.log("\nALL INVOICE & SHIPPING LABEL GUARDRAIL TESTS PASSED!");
