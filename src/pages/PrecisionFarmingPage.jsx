import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

export default function PrecisionFarmingPage() {
  const { user } = useAuth();
  const { weather, plots } = useFarmData();
  const { lang, t } = useLanguage();
  const p = t.precision;

  const [advice, setAdvice] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchAdvice = useCallback(async () => {
    const res = await fetch("/api/precision-advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: user?.location,
        weather,
        plots,
        lang: lang || "en",
      }),
    });
    if (!res.ok) return null;
    return res.json();
  }, [user?.location, weather, plots, lang]);

  useEffect(() => {
    let active = true;
    fetchAdvice().then((data) => {
      if (active && data) setAdvice(data);
    });
    return () => {
      active = false;
    };
  }, [fetchAdvice]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const data = await fetchAdvice();
      if (data) setAdvice(data);
    } finally {
      setLoading(false);
    }
  };

  const modules = advice
    ? [
        {
          title: p.irrigation,
          icon: "💧",
          rows: [
            [p.nextIrrigation, advice.irrigation?.nextTime],
            [p.amount, advice.irrigation?.amount],
          ],
          action: advice.irrigation?.action,
        },
        {
          title: p.fertilizer,
          icon: "🧪",
          rows: [
            [p.npk, advice.fertilizer?.npk],
            [p.dosage, advice.fertilizer?.dosage],
          ],
          action: advice.fertilizer?.action,
        },
        {
          title: p.pest,
          icon: "🐞",
          rows: [[p.pestRisk, advice.pest?.risk]],
          action: advice.pest?.action,
        },
        {
          title: p.harvest,
          icon: "🌾",
          rows: [
            [p.harvestDate, advice.harvest?.window],
            [p.yieldEst, advice.harvest?.yieldEst],
          ],
          action: advice.harvest?.action,
        },
      ]
    : [];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{p.title}</h1>
          <p className="page-subtitle">{p.subtitle}</p>
        </div>
        <div className="header-badges">
          {advice?.source && <span className="badge badge-green">{advice.source}</span>}
          <button type="button" className="btn btn-outline" onClick={handleRefresh} disabled={loading}>
            🔄 {p.recalculate}
          </button>
        </div>
      </div>

      <div className="grid-2">
        {modules.map((mod) => (
          <div key={mod.title} className="card">
            <h2 className="card-title">{mod.icon} {mod.title}</h2>
            <div className="stack-list">
              {mod.rows.map(([label, val]) => (
                <div key={label} className="metric-pair">
                  <span>{label}</span>
                  <strong>{val}</strong>
                </div>
              ))}
              <div className="action-box">
                <small>{p.action}</small>
                <strong>{mod.action}</strong>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
