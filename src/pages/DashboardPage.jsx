import { Link } from "react-router-dom";
import FarmVoiceBriefing from "../components/FarmVoiceBriefing";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

export default function DashboardPage() {
  const { apiHealth, weather, plots, liveAlerts } = useFarmData();
  const { lang, t } = useLanguage();
  const d = t.dashboard;

  const totalArea = plots.reduce((sum, p) => sum + (Number(p.areaAcres) || 0), 0).toFixed(1);
  const avgMoisture = plots.length
    ? Math.round(plots.reduce((sum, p) => sum + (Number(p.moisture) || 0), 0) / plots.length)
    : 0;

  const stats = [
    { label: d.area, value: `${totalArea} ${d.acresUnit}`, icon: "🏡" },
    { label: d.crops, value: String(plots.length), icon: "🌾" },
    { label: d.health, value: `${avgMoisture}%`, icon: "💧" },
    {
      label: d.weather,
      value: weather?.current ? `${weather.current.temp}°C` : "--",
      icon: weather?.current?.icon || "🌤️",
    },
  ];

  const getStatusBadge = (moisture) => {
    if (moisture < 40) return { label: d.alert, cls: "badge-red" };
    if (moisture < 55) return { label: d.moderate, cls: "badge-amber" };
    return { label: d.healthy, cls: "badge-green" };
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{d.title}</h1>
          <p className="page-subtitle">{d.overview} · {d.farmName}</p>
        </div>
        <div className="header-badges">
          <span className="badge badge-green">● {d.liveWeatherBadge} ({weather?.provider || "open-meteo"})</span>
          <Link to="/app/settings" className={`badge ${apiHealth.aiConfigured ? "badge-green" : "badge-amber"}`}>
            {apiHealth.aiConfigured ? `● ${d.aiConnected} (${apiHealth.aiProvider})` : `⚠ ${d.aiMissing}`}
          </Link>
        </div>
      </div>

      <FarmVoiceBriefing />

      <div className="grid-4">
        {stats.map((item) => (
          <div key={item.label} className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{item.label}</span>
              <span className="kpi-icon">{item.icon}</span>
            </div>
            <strong className="kpi-value">{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title">{d.cropStatus} & {d.soilMoisture}</h2>
          <div className="stack-list">
            {plots.map((plot) => {
              const badge = getStatusBadge(plot.moisture);
              return (
                <div key={plot.id} className="crop-row">
                  <div className="crop-row-head">
                    <div>
                      <strong>{plot.crop}</strong>
                      <small className="muted-inline"> · {plot.name} ({plot.areaAcres} {d.acresUnit})</small>
                    </div>
                    <span className={`badge ${badge.cls}`}>{badge.label}</span>
                  </div>
                  <div className="moisture-row">
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${plot.moisture}%` }} />
                    </div>
                    <span className="moisture-val">{plot.moisture}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">{d.notifications}</h2>
          <div className="stack-list">
            {liveAlerts.slice(0, 4).map((note) => {
              const badgeCls =
                note.severity === "high" ? "badge-red" : note.severity === "med" ? "badge-amber" : "badge-green";
              return (
                <div key={note.id} className="notif-item">
                  <span className={`badge ${badgeCls}`}>{note.icon}</span>
                  <span>{lang === "hi" ? note.hi : note.en}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
