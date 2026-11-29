export const INDONESIA_COURIERS = [
  {
    code: "JNE",
    name: "JNE Express",
    services: [
      { code: "REG", name: "REG - Layanan Reguler (1-3 hari)" },
      { code: "YES", name: "YES - Yakin Esok Sampai (1 hari)" },
      { code: "OKE", name: "OKE - Ongkos Kirim Ekonomis (2-5 hari)" },
      { code: "JTR", name: "JTR - JNE Trucking / Kargo (min. 10 kg)" },
    ],
  },
  {
    code: "JNT",
    name: "J&T Express",
    services: [
      { code: "EZ", name: "EZ - Layanan Reguler (1-3 hari)" },
      { code: "SUPER", name: "SUPER - Layanan Cepat (1 hari)" },
      { code: "J&T CARGO", name: "J&T Cargo - Layanan Kargo" },
      { code: "ECO", name: "ECO - Layanan Ekonomis" },
    ],
  },
  {
    code: "SICEPAT",
    name: "SiCepat Express",
    services: [
      { code: "SIUNTUNG", name: "SIUNTUNG - Reguler (1-3 hari)" },
      { code: "BEST", name: "BEST - Besok Sampai Tujuan (1 hari)" },
      { code: "GOKIL", name: "GOKIL - Cargo Kilat (min. 10 kg)" },
      { code: "HALU", name: "HALU - Hemat Luar Biasa" },
    ],
  },
  {
    code: "POS",
    name: "Pos Indonesia",
    services: [
      { code: "Pos Reguler", name: "Pos Reguler (2-4 hari)" },
      { code: "Pos Kilat Khusus", name: "Pos Kilat Khusus (1-2 hari)" },
      { code: "Pos Nextday", name: "Pos Nextday (1 hari)" },
      { code: "Pos Jumbo", name: "Pos Jumbo / Kargo" },
    ],
  },
  {
    code: "ANTERAJA",
    name: "Anteraja",
    services: [
      { code: "Regular", name: "Regular (1-3 hari)" },
      { code: "Next Day", name: "Next Day (1 hari)" },
      { code: "Cargo", name: "Cargo - Layanan Kargo" },
      { code: "Same Day", name: "Same Day (Hari yang sama)" },
    ],
  },
  {
    code: "TIKI",
    name: "TIKI",
    services: [
      { code: "REG", name: "REG - Reguler Service (1-3 hari)" },
      { code: "ONS", name: "ONS - Over Night Service (1 hari)" },
      { code: "ECO", name: "ECO - Economy Service" },
      { code: "TRC", name: "TRC - Trucking Service (Kargo)" },
    ],
  },
  {
    code: "LION",
    name: "Lion Parcel",
    services: [
      { code: "REGPACK", name: "REGPACK - Reguler (2-3 hari)" },
      { code: "ONEPACK", name: "ONEPACK - Overnight (1 hari)" },
      { code: "JAGOPACK", name: "JAGOPACK - Paket Hemat" },
      { code: "BIGPACK", name: "BIGPACK - Kargo Besar" },
    ],
  },
  {
    code: "WAHANA",
    name: "Wahana Express",
    services: [
      { code: "Express", name: "Express - Reguler (2-4 hari)" },
      { code: "Kargo", name: "Kargo - Layanan Kargo" },
    ],
  },
  {
    code: "NINJA",
    name: "Ninja Xpress",
    services: [
      { code: "Standard", name: "Standard (1-3 hari)" },
      { code: "Ninja Fast", name: "Ninja Fast (1 hari)" },
    ],
  },
  {
    code: "SPX",
    name: "SPX Express",
    services: [
      { code: "Standard", name: "Standard (1-3 hari)" },
      { code: "Hemat", name: "Hemat (Ekonomis)" },
      { code: "Instant", name: "Instant (1-2 jam)" },
    ],
  },
  {
    code: "GOSEND",
    name: "GoSend / GrabExpress",
    services: [
      { code: "Instant", name: "Instant Delivery (1-2 jam)" },
      { code: "Same Day", name: "Same Day Delivery (6-8 jam)" },
    ],
  },
  {
    code: "SAPX",
    name: "SAPX Express",
    services: [
      { code: "Satria REG", name: "Satria REG - Reguler (2-4 hari)" },
      { code: "Satria ODS", name: "Satria ODS - One Day Service (1 hari)" },
      { code: "Satria SDS", name: "Satria SDS - Same Day Service" },
      { code: "Satria Cargo", name: "Satria Cargo - Layanan Kargo" },
    ],
  },
  {
    code: "KURIR_TOKO",
    name: "Kurir Toko / Ambil Sendiri",
    services: [
      { code: "Kurir Internal", name: "Kurir Internal Toko" },
      { code: "Ambil di Tempat", name: "Ambil di Toko (Self-Pickup)" },
      { code: "Lainnya", name: "Lainnya / Manual" },
    ],
  },
];

export const formatWeight = (kg = 0) => {
  const w = Number(kg);
  if (!Number.isFinite(w) || w <= 0) return "-";
  const formatted = w % 1 === 0 ? String(w) : w.toFixed(2).replace(/\.?0+$/, "");
  return `${formatted} kg`;
};

const asObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

const asArray = (value) => (Array.isArray(value) ? value : []);

const text = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const number = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const formatMoney = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(number(value, 0));

export const formatDateTime = (value, isIndo = false) => {
  const normalized = text(value);
  if (!normalized || normalized === "Recently") return isIndo ? "Belum diatur" : "Not set";
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return normalized;
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const formatDateShort = (value, isIndo = false) => {
  const normalized = text(value);
  if (!normalized || normalized === "Recently") return "";
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return normalized;
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
  const raw = String(invoiceNo || "").trim();
  if (!raw && !orderId) return "-";
  if (/^TP-\d{6}-\w+/i.test(raw)) return raw;

  const d = createdAt ? new Date(createdAt) : null;
  const dateStr =
    d && !Number.isNaN(d.getTime())
      ? `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
      : "261111";

  const numPart = orderId
    ? String(orderId).padStart(4, "0")
    : raw.replace(/[^A-Za-z0-9]/g, "").slice(-4) || "0001";

  return `TP-${dateStr}-${numPart}`;
};

export const paymentStatusLabel = (status, isIndo = false) => {
  const norm = String(status || "").toUpperCase();
  if (norm === "PAID" || norm === "SETTLED") return isIndo ? "Lunas" : "Paid";
  if (norm === "UNPAID") return isIndo ? "Belum Bayar" : "Unpaid";
  if (norm === "EXPIRED") return isIndo ? "Kedaluwarsa" : "Expired";
  if (norm === "FAILED") return isIndo ? "Gagal" : "Failed";
  if (norm === "CANCELLED") return isIndo ? "Dibatalkan" : "Cancelled";
  if (norm === "PENDING_CONFIRMATION") return isIndo ? "Menunggu Konfirmasi" : "Awaiting Review";
  return isIndo ? "Belum Bayar" : "Unpaid";
};

export const fulfillmentStatusLabel = (status, isIndo = false) => {
  const norm = String(status || "").toUpperCase();
  if (norm === "DELIVERED" || norm === "COMPLETED") return isIndo ? "Selesai" : "Delivered";
  if (norm === "SHIPPED" || norm === "IN_TRANSIT") return isIndo ? "Sedang Dikirim" : "In Transit";
  if (norm === "PROCESSING" || norm === "PACKED") {
    return isIndo ? "Siap Dikirim" : "Packed";
  }
  if (norm === "TO_PACK" || norm === "READY_TO_FULFILL") {
    return isIndo ? "Perlu Dikemas" : "To Pack";
  }
  if (norm === "CANCELLED") return isIndo ? "Dibatalkan" : "Cancelled";
  if (norm === "RETURNED" || norm === "FAILED_DELIVERY") return isIndo ? "Pengembalian" : "Returns";
  return isIndo ? "Belum Diproses" : "Unfulfilled";
};

export const statusTone = (value) => {
  const normalized = text(value).toUpperCase();
  if (normalized.includes("PAID") || normalized.includes("DELIVER") || normalized.includes("COMPLETE")) return "green";
  if (normalized.includes("SHIP") || normalized.includes("TRANSIT")) return "blue";
  if (normalized.includes("TO_PACK") || normalized.includes("PROCESS") || normalized.includes("PACK")) return "orange";
  if (normalized.includes("PENDING") || normalized.includes("UNPAID") || normalized.includes("WAIT")) {
    return "amber";
  }
  if (normalized.includes("CANCEL") || normalized.includes("FAIL") || normalized.includes("EXPIRE") || normalized.includes("RETURN")) {
    return "red";
  }
  return "slate";
};

export const isPaymentSettled = (value) => {
  const normalized = text(value).toUpperCase();
  return normalized === "PAID" || normalized === "SETTLED" || normalized.includes("PAID");
};

export const getSynchronizedOrderStatus = ({ fulfillmentStatus, paymentStatus, orderStatus, isDigital = false }, isIndo = false) => {
  const f = String(fulfillmentStatus || "").toUpperCase();
  const p = String(paymentStatus || "").toUpperCase();
  const o = String(orderStatus || "").toUpperCase();

  if (/CANCELLED|CANCELED|EXPIRED|FAILED|VOID/.test(o) || /CANCELLED|EXPIRED|FAILED/.test(p)) {
    return {
      bucket: "cancelled",
      code: "CANCELLED",
      label: isIndo ? "Dibatalkan" : "Cancelled",
      tone: "red",
    };
  }

  if (/REFUNDED|RETURNED|RETURN/.test(o) || /REFUNDED|RETURNED|FAILED_DELIVERY/.test(f)) {
    return {
      bucket: "returns",
      code: "RETURNS",
      label: isIndo ? "Pengembalian" : "Returns",
      tone: "red",
    };
  }

  if (p !== "PAID" && p !== "SETTLED") {
    return {
      bucket: "unpaid",
      code: "UNPAID",
      label: isIndo ? "Belum Bayar" : "Unpaid",
      tone: "amber",
    };
  }

  if (isDigital) {
    return {
      bucket: "completed",
      substage: "delivered",
      code: "DELIVERED",
      label: isIndo ? "Akses Terkirim" : "Access Delivered",
      tone: "green",
    };
  }

  if (f === "DELIVERED" || o === "DELIVERED" || o === "COMPLETED") {
    return {
      bucket: "completed",
      substage: "order_arrived",
      code: "DELIVERED",
      label: isIndo ? "Pesanan Tiba" : "Order Arrived",
      tone: "green",
    };
  }

  if (f === "OUT_FOR_DELIVERY" || o === "OUT_FOR_DELIVERY") {
    return {
      bucket: "shipping",
      substage: "out_for_delivery",
      code: "OUT_FOR_DELIVERY",
      label: isIndo ? "Menuju Alamat" : "Out for Delivery",
      tone: "blue",
    };
  }

  if (f === "SHIPPED" || f === "IN_TRANSIT" || o === "SHIPPED") {
    return {
      bucket: "shipping",
      substage: "in_transit",
      code: "IN_TRANSIT",
      label: isIndo ? "Sedang Dikirim" : "In Transit",
      tone: "blue",
    };
  }

  if (f === "PACKED" || f === "PROCESSING") {
    return {
      bucket: "to_pack",
      substage: "packed",
      code: "PACKED",
      label: isIndo ? "Siap Dikirim" : "Packed",
      tone: "orange",
    };
  }

  // Payment is settled, fulfillment not yet dispatched -> To Pack
  return {
    bucket: "to_pack",
    substage: "to_pack",
    code: "TO_PACK",
    label: isIndo ? "Perlu Dikemas" : "To Pack",
    tone: "orange",
  };
};

const isStatusEnum = (val) =>
  [
    "DELIVERED",
    "SHIPPED",
    "PROCESSING",
    "PACKED",
    "UNFULFILLED",
    "CANCELLED",
    "PENDING",
    "COMPLETED",
    "WAITING_PAYMENT",
    "UNKNOWN",
  ].includes(String(val || "").trim().toUpperCase());

const sanitizeCourier = (val, isIndo = false) => {
  const trimmed = text(val);
  if (!trimmed || isStatusEnum(trimmed)) {
    return isIndo ? "Belum ditentukan" : "Pending assignment";
  }
  return trimmed;
};

const sanitizeMethod = (val) => {
  const trimmed = text(val);
  if (!trimmed || isStatusEnum(trimmed)) {
    return "-";
  }
  return trimmed;
};

const findAction = (actions, code) =>
  asArray(actions).find((action) => text(action?.code).toUpperCase() === code) || null;

const isActionEnabled = (action) => Boolean(action && action.enabled !== false);

const normalizeItems = (items, isIndo = false) =>
  asArray(items).map((item, index) => {
    const row = asObject(item);
    const quantity = number(row.quantity ?? row.qty, 0);
    const price = number(row.price ?? row.priceSnapshot, 0);
    const subtotal = number(row.subtotal ?? row.totalPrice, price * quantity);
    const weight = number(
      row.weight ??
      row.product?.weight ??
      row.Product?.weight ??
      row.attributes?.weight,
      0
    );
    const lineWeight = weight * quantity;
    const name = text(
      row.productName ?? row.productNameSnapshot ?? row.name ?? row.product?.name,
      `${isIndo ? "Produk" : "Product"} ${index + 1}`
    );
    const productType = String(
      row.productType ||
      row.productTypeSnapshot ||
      row.product?.productType ||
      row.product?.seo?.productType ||
      "physical"
    ).toLowerCase();
    const isDigital = productType === "digital" || Boolean(row.isDigital);
    const isService = productType === "service" || Boolean(row.isService);
    const isPhysical = productType === "physical";
    const digitalAssetUrl = text(
      row.digitalAssetUrl ||
      row.product?.digitalAssetUrl ||
      row.product?.seo?.digitalAssetUrl
    );

    return {
      id: row.id ?? index,
      productId: row.productId ?? row.product?.id,
      name,
      variantLabel: text(row.variantLabel ?? row.variant, isIndo ? "Standar" : "Standard item"),
      quantity,
      price,
      priceLabel: formatMoney(price),
      subtotal,
      subtotalLabel: formatMoney(subtotal),
      imageUrl: text(row.imageUrl ?? row.image ?? row.imageSnapshot ?? row.product?.image),
      weight: isDigital || isService ? 0 : weight,
      lineWeight: isDigital || isService ? 0 : lineWeight,
      weightLabel: !isDigital && !isService && weight > 0 ? formatWeight(weight) : null,
      lineWeightLabel: !isDigital && !isService && lineWeight > 0 ? formatWeight(lineWeight) : null,
      productType,
      isDigital,
      isService,
      isPhysical,
      digitalAssetUrl,
      serviceDeliveryType: text(row.serviceDeliveryType || row.product?.seo?.serviceDeliveryType, "online"),
      serviceDuration: text(row.serviceDuration || row.product?.seo?.serviceDuration),
      serviceInstructions: text(row.serviceInstructions || row.product?.seo?.serviceInstructions),
      serviceContactWhatsapp: text(row.serviceContactWhatsapp || row.product?.seo?.serviceContactWhatsapp),
    };
  });

const normalizeTimeline = ({ timeline, createdAt, paidAt, paymentStatus, fulfillmentStatus, isIndo = false }) => {
  const explicitTimeline = asArray(timeline).map((event, index) => {
    const row = asObject(event);
    return {
      id: row.id ?? index,
      label: text(row.label ?? row.status, isIndo ? "Pembaruan Pengiriman" : "Shipment update"),
      description: text(row.description),
      createdAtLabel: formatDateTime(row.createdAt ?? row.timestamp, isIndo),
      complete: true,
    };
  });

  if (explicitTimeline.length) return explicitTimeline;

  const paid = isPaymentSettled(paymentStatus);
  const isDelivered = fulfillmentStatus === "DELIVERED";
  const isShipped = isDelivered || fulfillmentStatus === "SHIPPED";
  const isPacked = isShipped || fulfillmentStatus === "PROCESSING" || fulfillmentStatus === "PACKED";

  const list = [
    {
      id: "created",
      label: isIndo ? "Pesanan Dibuat" : "Order Created",
      description: isIndo ? "Pesanan dibuat oleh pembeli." : "Order placed by customer.",
      createdAtLabel: formatDateTime(createdAt, isIndo),
      complete: true,
    },
    {
      id: "paid",
      label: paid
        ? isIndo
          ? "Pembayaran Terverifikasi"
          : "Payment Confirmed"
        : isIndo
        ? "Menunggu Pembayaran"
        : "Awaiting Payment",
      description: paid
        ? isIndo
          ? "Pembayaran pesanan telah berhasil diverifikasi."
          : "Payment verified successfully."
        : isIndo
        ? "Menunggu penyelesaian pembayaran oleh pembeli."
        : "Awaiting customer payment.",
      createdAtLabel: paid ? formatDateTime(paidAt, isIndo) : (isIndo ? "Menunggu" : "Pending"),
      complete: paid,
    },
    {
      id: "packing",
      label: isPacked
        ? isIndo
          ? "Pesanan Dikemas"
          : "Order Packed"
        : isIndo
        ? "Siap Dikemas"
        : "Ready to Pack",
      description: isPacked
        ? isIndo
          ? "Pesanan telah dikemas oleh toko dan siap dikirim."
          : "Order packed by store and ready for shipment."
        : isIndo
        ? "Pesanan menunggu pengemasan oleh penjual."
        : "Awaiting store packaging.",
      createdAtLabel: isPacked ? (isIndo ? "Siap" : "Ready") : (isIndo ? "Menunggu" : "Pending"),
      complete: isPacked,
    },
  ];

  if (isShipped) {
    list.push({
      id: "shipped",
      label: isIndo ? "Dalam Pengiriman" : "In Transit",
      description: isIndo
        ? "Paket telah diserahkan kepada kurir pengiriman."
        : "Package picked up by courier and in transit.",
      createdAtLabel: isIndo ? "Dalam perjalanan" : "In transit",
      complete: true,
    });
  }

  if (isDelivered) {
    list.push({
      id: "delivered",
      label: isIndo ? "Pesanan Selesai" : "Delivered",
      description: isIndo
        ? "Pesanan telah berhasil diterima oleh pembeli."
        : "Package delivered successfully to buyer.",
      createdAtLabel: isIndo ? "Selesai" : "Delivered",
      complete: true,
    });
  }

  return list;
};

const buildProgressSteps = ({ syncStatus, isPaid, createdAt, paidAt, isIndo = false, isDigital = false }) => {
  if (isDigital) {
    return [
      {
        code: "NEW",
        label: isIndo ? "Baru" : "New",
        complete: true,
        active: true,
        dateLabel: formatDateShort(createdAt, isIndo),
      },
      {
        code: "PAID",
        label: isIndo ? "Lunas" : "Paid",
        complete: isPaid,
        active: isPaid,
        dateLabel: isPaid ? formatDateShort(paidAt, isIndo) : (isIndo ? "Menunggu" : "Pending"),
      },
      {
        code: "DELIVERED",
        label: isIndo ? "Akses Terkirim" : "Access Delivered",
        complete: isPaid,
        active: isPaid,
        dateLabel: isPaid ? (isIndo ? "Siap Diunduh" : "Ready to download") : (isIndo ? "Menunggu" : "Pending"),
      },
    ];
  }

  const syncBucket = syncStatus?.bucket || "to_pack";
  const substage = syncStatus?.substage || "";
  const isShipped = ["shipping", "completed"].includes(syncBucket);
  const isDelivered = syncBucket === "completed";
  const isOutForDelivery = substage === "out_for_delivery" || isDelivered;

  return [
    {
      code: "NEW",
      label: isIndo ? "Baru" : "New",
      complete: true,
      active: true,
      dateLabel: formatDateShort(createdAt, isIndo),
    },
    {
      code: "PAID",
      label: isIndo ? "Lunas" : "Paid",
      complete: isPaid,
      active: isPaid,
      dateLabel: isPaid ? formatDateShort(paidAt, isIndo) : (isIndo ? "Menunggu" : "Pending"),
    },
    {
      code: "PACKED",
      label: isIndo ? "Dikemas" : "Packed",
      complete: isShipped || substage === "packed",
      active: syncBucket === "to_pack" && substage !== "packed",
      dateLabel: isShipped || substage === "packed" ? (isIndo ? "Siap" : "Ready") : (isIndo ? "Menunggu" : "Pending"),
    },
    {
      code: "IN_TRANSIT",
      label: isIndo ? "Sedang Dikirim" : "In Transit",
      complete: isDelivered || isOutForDelivery,
      active: (syncBucket === "shipping" && !isOutForDelivery) || (syncBucket === "to_pack" && substage === "packed"),
      dateLabel: isShipped ? (isIndo ? "Perjalanan" : "In transit") : (isIndo ? "Menunggu" : "Pending"),
    },
    {
      code: "OUT_FOR_DELIVERY",
      label: isIndo ? "Menuju Alamat" : "Out for Delivery",
      complete: isDelivered,
      active: substage === "out_for_delivery",
      dateLabel: isDelivered ? (isIndo ? "Selesai" : "Done") : isOutForDelivery ? (isIndo ? "Pengantaran" : "Delivering") : (isIndo ? "Menunggu" : "Pending"),
    },
    {
      code: "DELIVERED",
      label: isIndo ? "Pesanan Tiba" : "Order Arrived",
      complete: isDelivered,
      active: isDelivered,
      dateLabel: isDelivered ? (isIndo ? "Tiba" : "Delivered") : (isIndo ? "Menunggu" : "Pending"),
    },
  ];
};

export const buildSellerSuborderFulfillmentPayload2026 = (action, draft = {}) => {
  const actionCode = text(action).toUpperCase();
  const payload = { action: actionCode };

  if (
    actionCode === "MARK_SHIPPED" ||
    actionCode === "MARK_PROCESSING" ||
    actionCode === "UPDATE_TRACKING"
  ) {
    const trackingNumber = text(draft.trackingNumber);
    const courierCode = text(draft.shippingProvider ?? draft.courierCode);
    const courierService = text(draft.courierService);
    if (trackingNumber) payload.trackingNumber = trackingNumber;
    if (courierCode && !isStatusEnum(courierCode)) payload.courierCode = courierCode;
    if (courierService && !isStatusEnum(courierService)) payload.courierService = courierService;
    if (draft.shippingFee !== undefined && draft.shippingFee !== null && String(draft.shippingFee).trim() !== "") {
      const parsedFee = Number(draft.shippingFee);
      if (Number.isFinite(parsedFee) && parsedFee >= 0) {
        payload.shippingFee = parsedFee;
      }
    }
    const rawWeight = draft.packageWeight ?? draft.totalWeight;
    if (rawWeight !== undefined && rawWeight !== null && String(rawWeight).trim() !== "") {
      const parsedWeight = Number(rawWeight);
      if (Number.isFinite(parsedWeight) && parsedWeight >= 0) {
        payload.totalWeight = parsedWeight;
        payload.packageWeight = parsedWeight;
      }
    }
  }

  return payload;
};

export const normalizeSellerSuborderDetailFor2026 = ({ suborder, routes = {}, isIndo = false }) => {
  const detail = asObject(suborder);
  const order = asObject(detail.suborder);
  const customer = asObject(detail.customer);
  const shipping = asObject(detail.shipping);
  const payment = asObject(detail.payment);
  const totals = asObject(detail.totals);
  const actions = asArray(order.fulfillmentActions);
  const markPackedAction = findAction(actions, "MARK_PROCESSING");
  const markShippedAction = findAction(actions, "MARK_SHIPPED");
  const markDeliveredAction = findAction(actions, "MARK_DELIVERED");
  const markFailedDeliveryAction = findAction(actions, "MARK_FAILED_DELIVERY");
  const markReturnedAction = findAction(actions, "MARK_RETURNED");

  // Robustly extract payment and fulfillment statuses
  const rawPaymentStatus = text(
    order.paymentStatus ?? detail.paymentStatus ?? payment.status,
    "UNPAID"
  ).toUpperCase();
  const rawFulfillmentStatus = text(
    order.fulfillmentStatus ?? detail.fulfillmentStatus ?? (order.status !== "UNPAID" ? order.status : null),
    "UNFULFILLED"
  ).toUpperCase();
  const rawShippingStatusCode = text(
    order.shippingStatusCode ?? detail.shippingStatusCode ?? detail.shippingStatus ?? rawFulfillmentStatus,
    rawFulfillmentStatus
  ).toUpperCase();
  const isShippingException = ["FAILED_DELIVERY", "RETURNED"].includes(rawShippingStatusCode);
  const withdrawalEligibility = order.withdrawalEligibility ?? detail.withdrawalEligibility ?? null;
  const rawParentOrderStatus = text(detail.orderStatus ?? order.orderStatus ?? detail.order?.status, "").toUpperCase();

  const isPaid = isPaymentSettled(rawPaymentStatus);

  const normItems = normalizeItems(detail.items, isIndo);
  const isDigitalOrder =
    Boolean(order.isDigital || detail.isDigital) ||
    (normItems.length > 0 && normItems.every((it) => it.isDigital));
  const hasDigitalItems =
    Boolean(order.hasDigitalItems || detail.hasDigitalItems) ||
    normItems.some((it) => it.isDigital);
  const isServiceOrder =
    Boolean(order.isService || detail.isService) ||
    (normItems.length > 0 && normItems.every((it) => it.isService));
  const hasServiceItems =
    Boolean(order.hasServiceItems || detail.hasServiceItems) ||
    normItems.some((it) => it.isService);
  const isNonPhysicalOrder = isDigitalOrder || isServiceOrder;

  const primaryDigitalAssetUrl =
    normItems.find((it) => it.digitalAssetUrl)?.digitalAssetUrl ||
    text(order.digitalAssetUrl || detail.digitalAssetUrl || "");

  // Synchronized 6-phase status bucket
  const syncStatus = getSynchronizedOrderStatus(
    {
      fulfillmentStatus: rawFulfillmentStatus,
      paymentStatus: rawPaymentStatus,
      orderStatus: rawParentOrderStatus,
      isDigital: isDigitalOrder,
    },
    isIndo
  );

  const createdAt = order.createdAt || order.orderDate || null;
  const paidAt = payment.paidAt || null;

  const rawCourier =
    shipping.courier ||
    shipping.courierCode ||
    detail.courierCode ||
    detail.shipping?.courier ||
    detail.shipping?.courierCode ||
    "";
  const rawMethod =
    shipping.method ||
    shipping.courierService ||
    detail.courierService ||
    detail.shipping?.courierService ||
    detail.shipping?.method ||
    "";
  const rawTracking = text(
    shipping.trackingNo ||
    shipping.trackingNumber ||
    detail.trackingNumber ||
    detail.shipping?.trackingNumber ||
    detail.shipping?.trackingNo
  );
  const safeTracking =
    rawTracking && !rawTracking.toLowerCase().includes("no tracking") ? rawTracking : "";

  // Return & Dispute extraction
  const returnStatus = String(detail.returnStatus || order.returnStatus || "NONE").toUpperCase();
  const returnReason = detail.returnReason || order.returnReason || null;
  const returnNotes = detail.returnNotes || order.returnNotes || null;
  const returnSolutionType = detail.returnSolutionType || order.returnSolutionType || "REFUND_ONLY";
  const returnBankDetails = detail.returnBankDetails || order.returnBankDetails || null;
  const returnRequestedAt = detail.returnRequestedAt || order.returnRequestedAt || null;
  const returnSellerNotes = detail.returnSellerNotes || order.returnSellerNotes || null;
  const returnSellerRespondedAt = detail.returnSellerRespondedAt || order.returnSellerRespondedAt || null;
  const returnAdminNotes = detail.returnAdminNotes || order.returnAdminNotes || null;
  const returnAdminDecidedAt = detail.returnAdminDecidedAt || order.returnAdminDecidedAt || null;

  const returnDispute = {
    returnStatus,
    returnReason,
    returnNotes,
    returnSolutionType,
    returnBankDetails,
    returnRequestedAt,
    returnSellerNotes,
    returnSellerRespondedAt,
    returnAdminNotes,
    returnAdminDecidedAt,
    isActive: ["RETURN_REQUESTED", "RETURN_DISPUTED"].includes(returnStatus),
    isApproved: returnStatus === "RETURN_APPROVED",
    isDisputed: returnStatus === "RETURN_DISPUTED",
    isRefunded: returnStatus === "REFUNDED",
    isRejected: returnStatus === "RETURN_REJECTED",
  };

  // Next step guidance for the seller
  const nextStep = (() => {
    if (returnStatus === "RETURN_REQUESTED") {
      return {
        bucket: "warning",
        title: isIndo ? "Pengajuan Pengembalian Aktif dari Pembeli" : "Return Request Active from Buyer",
        description: isIndo
          ? "Pembeli telah mengajukan pengembalian barang & dana. Mohon tinjau alasan komplain dan pilih respon Anda (Setujui atau Ajukan Banding)."
          : "Buyer requested a return. Please review and respond.",
        icon: "alert-triangle",
        badge: isIndo ? "Tindakan Diperlukan" : "Action Required",
        badgeTone: "amber",
      };
    }

    if (returnStatus === "RETURN_DISPUTED") {
      return {
        bucket: "warning",
        title: isIndo ? "Dalam Mediasi Admin TP Preneurs" : "In Admin Dispute Mediation",
        description: isIndo
          ? "Anda telah mengajukan sanggahan/banding. Tim kepatuhan platform TP Preneurs sedang meneliti bukti untuk keputusan penengah."
          : "Dispute in moderation by TP Preneurs platform team.",
        icon: "alert-triangle",
        badge: isIndo ? "Mediasi Admin" : "Mediation",
        badgeTone: "blue",
      };
    }

    if (returnStatus === "RETURN_APPROVED") {
      return {
        bucket: "completed",
        title: isIndo ? "Pengembalian Disetujui Penjual" : "Return Approved by Seller",
        description: isIndo
          ? "Anda telah menyetujui pengembalian. Dana transaksi pembeli akan diselesaikan sistem."
          : "You approved this return & refund.",
        icon: "check",
        badge: isIndo ? "Disetujui" : "Approved",
        badgeTone: "green",
      };
    }

    if (returnStatus === "REFUNDED") {
      return {
        bucket: "completed",
        title: isIndo ? "Pengembalian Dana Selesai" : "Order Refunded",
        description: isIndo
          ? "Berdasarkan keputusan mediasi Admin, dana transaksi disetujui untuk direfund kepada pembeli."
          : "Per Admin mediation decision, order funds were approved for buyer refund.",
        icon: "check",
        badge: isIndo ? "Refund Selesai" : "Refunded",
        badgeTone: "green",
      };
    }

    if (returnStatus === "RETURN_REJECTED") {
      return {
        bucket: "completed",
        title: isIndo ? "Sanggahan Toko Diterima Admin" : "Dispute Resolved in Store's Favor",
        description: isIndo
          ? "Komplain pengembalian pembeli ditolak setelah mediasi Admin dan dana dilepaskan ke toko Anda."
          : "Buyer return claim rejected after Admin mediation; funds released to your store.",
        icon: "check",
        badge: isIndo ? "Dana Dilepas" : "Released",
        badgeTone: "green",
      };
    }

    if (rawShippingStatusCode === "FAILED_DELIVERY") {
      return {
        bucket: "warning",
        title: isIndo ? "Kendala Pengiriman: Kurir Gagal Antar" : "Shipping Exception: Failed Delivery",
        description: isIndo
          ? "Kurir mencatat pengiriman gagal / tertunda. Hubungi pembeli via WhatsApp untuk verifikasi patokan alamat, lalu perbarui resi (kirim ulang) atau tandai retur."
          : "Courier recorded a failed delivery. Verify buyer address via WhatsApp, then re-dispatch or mark returned.",
        icon: "alert-triangle",
        badge: isIndo ? "Kendala Kurir" : "Failed Delivery",
        badgeTone: "amber",
      };
    }

    if (rawShippingStatusCode === "RETURNED") {
      return {
        bucket: "warning",
        title: isIndo ? "Paket Dalam Status Retur ke Toko" : "Package Returned to Seller",
        description: isIndo
          ? "Paket dikembalikan ekspedisi. Tim Admin akan memproses rekonsiliasi pengiriman atau koordinasi pengembalian dana dengan pembeli."
          : "Package returned by courier. Platform Admin is overseeing shipping reconciliation.",
        icon: "alert-triangle",
        badge: isIndo ? "Paket Retur" : "Returned",
        badgeTone: "red",
      };
    }

    if (isDigitalOrder) {
      if (isPaid) {
        return {
          bucket: "completed",
          title: isIndo ? "Pesanan Digital Selesai" : "Digital Order Completed",
          description: isIndo
            ? "Akses produk digital (link file & petunjuk unduhan) telah otomatis aktif di akun pembeli."
            : "Digital product access has been automatically delivered to the buyer.",
          icon: "check",
          badge: isIndo ? "Akses Terkirim" : "Delivered",
          badgeTone: "green",
        };
      }
      return {
        bucket: "unpaid",
        title: isIndo ? "Menunggu Pembayaran Pembeli" : "Awaiting Customer Payment",
        description: isIndo
          ? "Pesanan digital belum dibayar. Akses unduhan akan otomatis aktif begitu pembeli menyelesaikan pembayaran."
          : "Digital order is unpaid. Download access will automatically unlock once payment is verified.",
        icon: "clock",
        badge: isIndo ? "Belum Bayar" : "Unpaid",
        badgeTone: "amber",
      };
    }

    if (isServiceOrder) {
      if (isPaid) {
        return {
          bucket: "service_active",
          title: isIndo ? "Pesanan Layanan / Jasa Siap Diproses" : "Service Order Active",
          description: isIndo
            ? "Pembayaran telah terverifikasi. Silakan hubungi pembeli via WhatsApp untuk konfirmasi brief atau jadwal pengerjaan jasa."
            : "Payment verified. Please contact the buyer via WhatsApp to confirm the brief or schedule.",
          icon: "briefcase",
          badge: isIndo ? "Layanan Siap Diproses" : "Service Ready",
          badgeTone: "orange",
        };
      }
      return {
        bucket: "unpaid",
        title: isIndo ? "Menunggu Pembayaran Layanan" : "Awaiting Service Payment",
        description: isIndo
          ? "Pembeli belum menyelesaikan pembayaran untuk pesanan layanan ini."
          : "Customer has not completed payment for this service order.",
        icon: "clock",
        badge: isIndo ? "Belum Bayar" : "Unpaid",
        badgeTone: "amber",
      };
    }

    switch (syncStatus.bucket) {
      case "to_pack": {
        const isAlreadyPacked =
          syncStatus.substage === "packed" ||
          rawFulfillmentStatus === "PROCESSING" ||
          rawFulfillmentStatus === "PACKED";

        if (isAlreadyPacked) {
          return {
            bucket: "to_pack",
            substage: "packed",
            isAlreadyPacked: true,
            title: isIndo ? "Langkah Selanjutnya: Kirim Pesanan ke Kurir" : "Next Step: Ship Order to Courier",
            description: isIndo
              ? "Produk telah selesai dikemas. Masukkan nomor resi ekspedisi pada form pengiriman di bawah, lalu klik 'Kirim Pesanan'."
              : "Product packaging completed. Enter courier tracking number below, then click 'Ship Order'.",
            icon: "truck",
            primaryAction: "MARK_SHIPPED",
            primaryLabel: isIndo ? "Kirim Pesanan" : "Ship Order",
            secondaryAction: null,
            secondaryLabel: null,
            canShip: true,
            canPack: false,
            badge: isIndo ? "Siap Dikirim" : "Packed",
            badgeTone: "orange",
          };
        }

        return {
          bucket: "to_pack",
          substage: "to_pack",
          isAlreadyPacked: false,
          title: isIndo ? "Langkah Selanjutnya: Kemas & Kirim Pesanan" : "Next Step: Pack & Ship Order",
          description: isIndo
            ? "Pembayaran telah terverifikasi. Kemas produk fisik pesanan. Klik 'Tandai Siap Dikemas' setelah dibungkus, atau langsung isi resi dan klik 'Kirim Pesanan'."
            : "Payment verified. Pack the order items. Click 'Mark as Packed' once boxed, or enter tracking and click 'Ship Order'.",
          icon: "package",
          primaryAction: "MARK_SHIPPED",
          primaryLabel: isIndo ? "Kirim Pesanan" : "Ship Order",
          secondaryAction: "MARK_PROCESSING",
          secondaryLabel: isIndo ? "Tandai Siap Dikemas" : "Mark as Packed",
          canShip: true,
          canPack: true,
          badge: isIndo ? "Perlu Dikemas" : "To Pack",
          badgeTone: "orange",
        };
      }
      case "shipping":
        if (!safeTracking) {
          return {
            bucket: "shipping",
            title: isIndo ? "Langkah Selanjutnya: Lengkapi Nomor Resi" : "Next Step: Enter Tracking Number",
            description: isIndo
              ? "Pesanan dalam status dikirim. Masukkan nomor resi ekspedisi pada formulir pengiriman di bawah agar pembeli dapat melacak paket."
              : "Order is in transit. Enter courier tracking number below so customer can track the package.",
            icon: "truck",
            primaryAction: "UPDATE_TRACKING",
            primaryLabel: isIndo ? "Simpan Resi" : "Save Tracking",
            canUpdateTracking: true,
            canDeliver: true,
            badge: isIndo ? "Sedang Dikirim" : "Shipping",
            badgeTone: "blue",
          };
        }
        return {
          bucket: "shipping",
          title: isIndo ? "Langkah Selanjutnya: Pantau Pengiriman" : "Next Step: Track Shipment",
          description: isIndo
            ? `Paket dalam perjalanan ekspedisi ${rawCourier ? `(${rawCourier})` : ""}. Konfirmasi selesai jika pembeli telah menerima pesanan.`
            : `Package in transit ${rawCourier ? `(${rawCourier})` : ""}. Confirm delivery once customer receives it.`,
          icon: "truck",
          primaryAction: "MARK_DELIVERED",
          primaryLabel: isIndo ? "Tandai Selesai" : "Mark as Delivered",
          canDeliver: true,
          badge: isIndo ? "Sedang Dikirim" : "Shipping",
          badgeTone: "blue",
        };
      case "completed":
        return {
          bucket: "completed",
          title: isIndo ? "Pesanan Selesai" : "Order Completed",
          description: isIndo
            ? "Pesanan telah diterima oleh pembeli. Dana penjualan telah masuk ke Saldo Toko Anda."
            : "Order delivered. Sale earnings credited to your store balance.",
          icon: "check",
          badge: isIndo ? "Selesai" : "Completed",
          badgeTone: "green",
        };
      case "unpaid":
        return {
          bucket: "unpaid",
          title: isIndo ? "Menunggu Pembayaran Pembeli" : "Awaiting Customer Payment",
          description: isIndo
            ? "Pesanan belum dibayar. Jangan kirim barang sebelum pembayaran berhasil diverifikasi."
            : "Order is unpaid. Do not ship until payment is confirmed.",
          icon: "clock",
          badge: isIndo ? "Belum Bayar" : "Unpaid",
          badgeTone: "amber",
        };
      case "returns":
        return {
          bucket: "returns",
          title: isIndo ? "Pengembalian / Kendala Pengiriman" : "Return / Delivery Issue",
          description: isIndo
            ? "Pesanan mengalami kendala pengiriman atau retur barang. Hubungi kurir atau pembeli."
            : "Shipment issue or return recorded. Please contact courier or buyer.",
          icon: "alert",
          badge: isIndo ? "Pengembalian" : "Returns",
          badgeTone: "red",
        };
      case "cancelled":
      default:
        return {
          bucket: "cancelled",
          title: isIndo ? "Pesanan Dibatalkan" : "Order Cancelled",
          description: isIndo
            ? "Pesanan telah dibatalkan atau masa pembayaran telah berakhir."
            : "Order was cancelled or payment expired.",
          icon: "x",
          badge: isIndo ? "Dibatalkan" : "Cancelled",
          badgeTone: "red",
        };
    }
  })();

  const rawParentOrderNo = text(order.orderNumber ?? order.invoiceNo, "Order");
  const parentOrderId = order.orderId || order.order?.id || null;
  const compactReference = formatCompactOrderNumber(rawParentOrderNo, parentOrderId, createdAt);
  const compactSuborderNo = order.suborderNo
    ? order.suborderNo.replace(/^STORE-IDEMP-[A-Fa-f0-9]+/, compactReference)
    : `${compactReference}-S01`;

  const calculatedTotalWeight = normItems.reduce((sum, it) => sum + (it.lineWeight || 0), 0);
  const pkg = asObject(detail.package);
  const rawShipmentSnapshotWeight = detail.shipment?.shippingRateSnapshot?.totalWeight ?? detail.shipment?.shippingRateSnapshot?.weight;
  const storedTotalWeight = number(
    rawShipmentSnapshotWeight ?? pkg.weight ?? pkg.totalWeight ?? shipping.totalWeight ?? detail.totalWeight,
    calculatedTotalWeight
  );
  const totalWeight = storedTotalWeight > 0 ? storedTotalWeight : calculatedTotalWeight;
  const isWeightSynced = calculatedTotalWeight > 0 && Math.abs(totalWeight - calculatedTotalWeight) < 0.001;
  const totalWeightLabel = formatWeight(totalWeight);

  const rawPaymentMethod =
    payment.method && !payment.method.toLowerCase().includes("no payment") && !payment.method.toLowerCase().includes("tidak")
      ? payment.method
      : text(
          detail.paymentMethodLabel ||
          detail.paymentMethod ||
          order.paymentMethodLabel ||
          order.paymentMethod,
          isIndo ? "Metode Pembayaran Online" : "Online Payment"
        );

  const printLabel = asObject(order.printLabel ?? detail.printLabel);

  return {
    id: order.suborderId ?? order.id ?? null,
    orderId: parentOrderId,
    reference: compactReference,
    rawReference: rawParentOrderNo,
    suborderNo: compactSuborderNo,
    rawSuborderNo: text(order.suborderNo, isIndo ? "Sub-pesanan Toko" : "Store suborder"),
    scopeLabel: text(order.channel, isIndo ? "Pesanan Toko Tunggal" : "Single Store"),
    ordersPath: routes.orders || "/seller/stores",
    createdAt,
    createdAtLabel: formatDateTime(createdAt, isIndo),
    paidAtLabel: formatDateTime(paidAt, isIndo),

    returnStatus,
    returnReason,
    returnNotes,
    returnSolutionType,
    returnBankDetails,
    returnRequestedAt,
    returnSellerNotes,
    returnSellerRespondedAt,
    returnAdminNotes,
    returnAdminDecidedAt,
    returnDispute,
    shippingStatusCode: rawShippingStatusCode,
    isShippingException,
    withdrawalEligibility,

    statusBucket: syncStatus.bucket,
    syncStatus,
    nextStep,

    fulfillmentStatus: {
      code: rawFulfillmentStatus,
      label: syncStatus.label,
      tone: syncStatus.tone,
    },

    paymentStatus: {
      code: rawPaymentStatus,
      label: paymentStatusLabel(rawPaymentStatus, isIndo),
      tone: isPaid ? "green" : statusTone(rawPaymentStatus),
    },

    readinessStatus: {
      label: syncStatus.label,
      tone: syncStatus.tone,
    },

    progress: buildProgressSteps({
      syncStatus,
      isPaid,
      createdAt,
      paidAt,
      isIndo,
      isDigital: isDigitalOrder,
    }),

    customer: {
      name: text(customer.name, isIndo ? "Pelanggan" : "Customer"),
      email: text(customer.email),
      phone: text(customer.phone, "-"),
      address: text(customer.address, isIndo ? "Tidak ada alamat pengiriman." : "No shipping address available."),
      note: text(customer.note),
    },

    shipping: {
      status: syncStatus.label,
      statusTone: syncStatus.tone,
      method: sanitizeMethod(rawMethod),
      courier: sanitizeCourier(rawCourier, isIndo),
      courierRaw: rawCourier,
      methodRaw: rawMethod,
      trackingNo: safeTracking,
      trackingLabel: safeTracking || (isIndo ? "Belum ada resi" : "No tracking yet"),
      estimate: text(shipping.estimate),
      trackingUrl: `/order/tracking/${compactReference || rawParentOrderNo || parentOrderId}`,
      shippingFee: number(totals.shippingFee ?? detail.totals?.shippingAmount, 0),
      shippingFeeLabel: formatMoney(totals.shippingFee ?? detail.totals?.shippingAmount),
      totalWeight,
      totalWeightLabel,
      isWeightSynced,
      couriersList: INDONESIA_COURIERS,
    },

    package: {
      weight: totalWeight,
      weightLabel: totalWeightLabel,
      calculatedWeight: calculatedTotalWeight,
      isSynced: isWeightSynced,
      totalPhysicalItems: number(
        pkg.totalPhysicalItems,
        normItems.reduce((s, it) => s + it.quantity, 0)
      ),
    },

    payment: {
      method: rawPaymentMethod,
      proof: text(payment.proof, isIndo ? "Bukti tidak tersedia" : "No payment proof available"),
      paidAt,
    },
    canPrintLabel: Boolean(printLabel.canPrint),
    printLabelReason: text(
      printLabel.reason,
      printLabel.canPrint ? "Cetak Label Pengiriman" : "Label pengiriman belum tersedia."
    ),
    canMessageBuyer: Boolean(text(customer.phone || customer.email)),

    items: normItems,

    totals: {
      subtotal: number(totals.subtotal, 0),
      subtotalLabel: formatMoney(totals.subtotal),
      shippingFee: number(totals.shippingFee ?? detail.totals?.shippingAmount, 0),
      shippingFeeLabel: formatMoney(totals.shippingFee ?? detail.totals?.shippingAmount),
      serviceFee: number(totals.serviceFee, 0),
      serviceFeeLabel: formatMoney(totals.serviceFee),
      discount: number(totals.discount, 0),
      discountLabel: formatMoney(totals.discount),
      total: number(totals.total, 0),
      totalLabel: formatMoney(totals.total),
    },

    timeline: normalizeTimeline({
      timeline: detail.timeline,
      createdAt,
      paidAt,
      paymentStatus: rawPaymentStatus,
      fulfillmentStatus: rawFulfillmentStatus,
      isIndo,
    }),

    fulfillmentDraft: {
      trackingNumber: safeTracking,
      shippingProvider: isStatusEnum(rawCourier) ? "" : text(rawCourier),
      courierService: isStatusEnum(rawMethod) ? "" : text(rawMethod),
      shippingFee: number(totals.shippingFee ?? detail.totals?.shippingAmount, 0),
      totalWeight,
      packageWeight: totalWeight > 0 ? (totalWeight % 1 === 0 ? String(totalWeight) : totalWeight.toFixed(2).replace(/\.?0+$/, "")) : "",
      note: "",
    },

    internalNotes: text(detail.internalNotes),

    actions: {
      canMarkPacked:
        (syncStatus.bucket === "to_pack" &&
          syncStatus.substage !== "packed" &&
          rawFulfillmentStatus !== "PROCESSING" &&
          rawFulfillmentStatus !== "PACKED") ||
        (isActionEnabled(markPackedAction) &&
          rawFulfillmentStatus !== "PROCESSING" &&
          rawFulfillmentStatus !== "PACKED"),
      isPacked:
        syncStatus.substage === "packed" ||
        rawFulfillmentStatus === "PROCESSING" ||
        rawFulfillmentStatus === "PACKED",
      canMarkShipped: syncStatus.bucket === "to_pack" || isActionEnabled(markShippedAction),
      canMarkDelivered: syncStatus.bucket === "shipping" || isActionEnabled(markDeliveredAction),
      canMarkFailedDelivery:
        (syncStatus.bucket === "shipping" && !isNonPhysicalOrder && !isShippingException) ||
        isActionEnabled(markFailedDeliveryAction),
      canMarkReturned:
        (rawShippingStatusCode === "FAILED_DELIVERY" && !isNonPhysicalOrder) ||
        isActionEnabled(markReturnedAction),
      canReDispatch: rawShippingStatusCode === "FAILED_DELIVERY" && !isNonPhysicalOrder,
      markPackedReason: text(
        markPackedAction?.reason,
        isIndo ? "Aksi kemas belum tersedia untuk status ini." : "Mark packed is not available for this status."
      ),
      markShippedReason: text(
        markShippedAction?.reason,
        isIndo ? "Aksi kirim belum tersedia untuk status ini." : "Mark shipped is not available for this status."
      ),
      markDeliveredReason: text(
        markDeliveredAction?.reason,
        isIndo ? "Aksi terkirim belum tersedia untuk status ini." : "Mark delivered is not available for this status."
      ),
    },

    isDigitalOrder,
    hasDigitalItems,
    isServiceOrder,
    hasServiceItems,
    isNonPhysicalOrder,
    digitalAssetUrl: primaryDigitalAssetUrl,
  };
};
