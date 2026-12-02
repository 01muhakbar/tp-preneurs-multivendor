const DEFAULT_STORE_CURRENCY = "IDR";
const DEFAULT_STORE_LOCALE = "id-ID";
const STORE_CURRENCY_STORAGE_KEY = "storeCurrencyCode";
const STORE_CURRENCY_CATALOG_KEY = "storeCurrencyCatalog";

const LOCALE_BY_CURRENCY = {
  IDR: "id-ID",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  SGD: "en-SG",
};

const normalizeRupiahDisplay = (formattedValue) =>
  String(formattedValue || "")
    .replace(/\bIDR\b/gi, "Rp")
    .replace(/Rp(?=\S)/g, "Rp ")
    .replace(/\s+/g, " ")
    .trim();

const normalizeCurrency = (value) => {
  if (!value) return DEFAULT_STORE_CURRENCY;
  return String(value).trim().toUpperCase() || DEFAULT_STORE_CURRENCY;
};

let inMemoryCatalog = null;

const loadStoredCatalog = () => {
  if (inMemoryCatalog) return inMemoryCatalog;
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORE_CURRENCY_CATALOG_KEY) || "[]");
    if (Array.isArray(parsed)) {
      inMemoryCatalog = parsed;
      return parsed;
    }
  } catch {
    // ignore storage parse failure
  }
  return [];
};

export const setStoreCurrencyCatalog = (currencies) => {
  if (!Array.isArray(currencies) || currencies.length === 0) return;
  const cleaned = currencies
    .filter((c) => c && c.code)
    .map((c) => ({
      code: String(c.code).trim().toUpperCase(),
      name: String(c.name || c.code),
      symbol: String(c.symbol || c.code),
      exchangeRate: Number(c.exchangeRate) > 0 ? Number(c.exchangeRate) : 1,
      isDefault: Boolean(c.isDefault),
      decimalPlaces: Number.isInteger(Number(c.decimalPlaces))
        ? Number(c.decimalPlaces)
        : String(c.code).toUpperCase() === "IDR"
          ? 0
          : 2,
      symbolPosition: String(c.symbolPosition || "").toLowerCase() === "right" ? "right" : "left",
    }));

  inMemoryCatalog = cleaned;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORE_CURRENCY_CATALOG_KEY, JSON.stringify(cleaned));
      const baseCurrency = cleaned.find((c) => c.isDefault);
      if (baseCurrency && !window.localStorage.getItem(STORE_CURRENCY_STORAGE_KEY)) {
        window.localStorage.setItem(STORE_CURRENCY_STORAGE_KEY, baseCurrency.code);
      }
    } catch {
      // ignore storage write failure
    }
  }
};

export const getStoreCurrencyCatalog = () => loadStoredCatalog();

export const getStoreCurrencyMeta = (currencyCode = getStoreCurrencyCode()) => {
  const code = normalizeCurrency(currencyCode);
  const catalog = loadStoredCatalog();
  return catalog.find((c) => c.code === code) || null;
};

export const getStoreCurrencyCode = () => {
  if (typeof window === "undefined") return DEFAULT_STORE_CURRENCY;

  try {
    const raw = window.localStorage.getItem(STORE_CURRENCY_STORAGE_KEY);
    if (raw) {
      const normalized = normalizeCurrency(raw);
      const catalog = loadStoredCatalog();
      if (catalog.length === 0 || catalog.some((c) => c.code === normalized)) {
        return normalized;
      }
    }
    const base = loadStoredCatalog().find((c) => c.isDefault);
    return base?.code || DEFAULT_STORE_CURRENCY;
  } catch {
    return DEFAULT_STORE_CURRENCY;
  }
};

export const getStoreLocale = (currencyCode = DEFAULT_STORE_CURRENCY) => {
  const normalizedCurrency = normalizeCurrency(currencyCode);
  return LOCALE_BY_CURRENCY[normalizedCurrency] || DEFAULT_STORE_LOCALE;
};

export const formatStoreMoney = (
  amount,
  currencyCode = getStoreCurrencyCode(),
  options = {}
) => {
  const normalizedCurrency = normalizeCurrency(currencyCode);
  const locale = getStoreLocale(normalizedCurrency);
  const rawNumeric = Number(amount);
  if (!Number.isFinite(rawNumeric)) return "--";

  const meta = getStoreCurrencyMeta(normalizedCurrency);
  const rate = options?.convertFromBase && meta && !meta.isDefault ? meta.exchangeRate : 1;
  const numeric = rawNumeric * rate;
  const decimals =
    meta && Number.isInteger(meta.decimalPlaces)
      ? meta.decimalPlaces
      : normalizedCurrency === "IDR"
        ? 0
        : 2;

  const formatterOptions = {
    style: "currency",
    currency: normalizedCurrency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  };

  if (meta?.symbol && meta.symbolPosition === "right") {
    const numStr = numeric.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${numStr} ${meta.symbol}`;
  }

  try {
    const formatted = new Intl.NumberFormat(locale, formatterOptions).format(numeric);
    if (normalizedCurrency !== "IDR") return formatted;
    return normalizeRupiahDisplay(formatted);
  } catch {
    const numStr = numeric.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    if (meta?.symbol) {
      return meta.symbolPosition === "right" ? `${numStr} ${meta.symbol}` : `${meta.symbol} ${numStr}`;
    }
    if (normalizedCurrency === "IDR") {
      return normalizeRupiahDisplay(`Rp ${numeric.toLocaleString("id-ID")}`);
    }
    return `${normalizedCurrency} ${numStr}`;
  }
};
