import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

export default function MarketPricesPage() {
  const { t } = useLanguage();
  const m = t.market;

  const [query, setQuery] = useState("");
  const [source, setSource] = useState("curated");
  const [apiError, setApiError] = useState("");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchRates = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/market${forceRefresh ? "?refresh=1" : ""}`);
      if (res.ok) {
        const data = await res.json();
        setSource(data.source || "curated");
        setApiError(data.apiError || "");
        setRecords(data.records || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/market")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setSource(data.source || "curated");
          setApiError(data.apiError || "");
          setRecords(data.records || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.crop.toLowerCase().includes(q) ||
        r.mandi.toLowerCase().includes(q) ||
        (r.state || "").toLowerCase().includes(q)
    );
  }, [records, query]);

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{m.title}</h1>
          <p className="page-subtitle">{m.subtitle}</p>
        </div>
        <div className="header-badges">
          <span className={`badge ${source === "live" ? "badge-green" : "badge-amber"}`}>
            {source === "live" ? m.liveBadge : m.curatedBadge}
          </span>
          <button type="button" className="btn btn-outline" onClick={() => fetchRates(true)} disabled={loading}>
            🔄 {m.refreshBtn}
          </button>
          <input
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={m.searchPlaceholder}
          />
        </div>
      </div>

      {apiError && (
        <div className="alert-banner warn">
          ⚠️ {apiError} — showing baseline reference rates until rate limit resets or a fresh key is set in .env.local.
        </div>
      )}

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{m.cropCol}</th>
              <th>{m.mandiCol}</th>
              <th>{m.minMaxCol}</th>
              <th>{m.priceCol}</th>
              <th>{m.dateCol}</th>
            </tr>
          </thead>
          <tbody>
            {loading && records.length === 0 ? (
              <tr>
                <td colSpan={5}>Loading...</td>
              </tr>
            ) : (
              filtered.map((row, idx) => (
                <tr key={`${row.crop}-${row.mandi}-${idx}`}>
                  <td><strong>{row.crop}</strong></td>
                  <td>{row.mandi}{row.state ? `, ${row.state}` : ""}</td>
                  <td>₹{row.minPrice} – ₹{row.maxPrice}</td>
                  <td>
                    <span className="badge badge-green">₹{row.modalPrice}</span>
                  </td>
                  <td>
                    <small className="muted-inline">{row.arrivalDate || "Live"}</small>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
