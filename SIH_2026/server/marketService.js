import { getServerEnv } from "./env.js";

const CURATED_MANDI_RATES = [
  { crop: "Wheat (गेहूं)", mandi: "Lucknow", state: "Uttar Pradesh", minPrice: 2340, maxPrice: 2490, modalPrice: 2425, arrivalDate: "Baseline" },
  { crop: "Paddy / Rice (धान)", mandi: "Barabanki", state: "Uttar Pradesh", minPrice: 2210, maxPrice: 2380, modalPrice: 2310, arrivalDate: "Baseline" },
  { crop: "Cotton (कपास)", mandi: "Kanpur", state: "Uttar Pradesh", minPrice: 6950, maxPrice: 7300, modalPrice: 7150, arrivalDate: "Baseline" },
  { crop: "Mustard (सरसों)", mandi: "Agra", state: "Uttar Pradesh", minPrice: 5600, maxPrice: 5980, modalPrice: 5820, arrivalDate: "Baseline" },
  { crop: "Potato (आलू)", mandi: "Farrukhabad", state: "Uttar Pradesh", minPrice: 1120, maxPrice: 1380, modalPrice: 1250, arrivalDate: "Baseline" },
  { crop: "Maize (मक्का)", mandi: "Bahraich", state: "Uttar Pradesh", minPrice: 2050, maxPrice: 2240, modalPrice: 2150, arrivalDate: "Baseline" },
];

const CACHE_TTL_MS = 30 * 60 * 1000;
let liveCache = { key: "", fetchedAt: 0, records: [] };

function filterRecords(records, query) {
  const q = query.trim().toLowerCase();
  if (!q) return records;
  return records.filter(
    (r) =>
      r.crop.toLowerCase().includes(q) ||
      r.mandi.toLowerCase().includes(q) ||
      r.state.toLowerCase().includes(q)
  );
}

export async function getMarketRates(query = "", { forceRefresh = false } = {}) {
  const env = getServerEnv();
  const apiKey = env.DATA_GOV_IN_API_KEY?.trim() || "";
  let apiError = null;

  if (apiKey) {
    const cacheFresh =
      !forceRefresh &&
      liveCache.key === apiKey &&
      liveCache.records.length > 0 &&
      Date.now() - liveCache.fetchedAt < CACHE_TTL_MS;

    if (cacheFresh) {
      return {
        source: "live",
        apiError: null,
        records: filterRecords(liveCache.records, query),
      };
    }

    try {
      const url = `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=${encodeURIComponent(apiKey)}&format=json&limit=200`;
      const res = await fetch(url);
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error) detail = `${res.status}: ${errJson.error}`;
        } catch {
          // Ignore non-JSON error body
        }
        apiError = `data.gov.in error (${detail})`;
      } else {
        const data = await res.json();
        const records = (data.records || []).map((r) => ({
          crop: r.commodity || "Unknown",
          mandi: r.market || r.district || "Mandi",
          state: r.state || "",
          minPrice: Number(r.min_price) || 0,
          maxPrice: Number(r.max_price) || 0,
          modalPrice: Number(r.modal_price) || 0,
          arrivalDate: r.arrival_date || "",
        }));
        if (records.length > 0) {
          liveCache = { key: apiKey, fetchedAt: Date.now(), records };
          return {
            source: "live",
            apiError: null,
            records: filterRecords(records, query),
          };
        }
        apiError = "data.gov.in returned 0 mandi records";
      }
    } catch (err) {
      apiError = `data.gov.in network error (${err.message})`;
    }
  }

  return {
    source: "curated",
    apiError,
    records: filterRecords(CURATED_MANDI_RATES, query),
  };
}
