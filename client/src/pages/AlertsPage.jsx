import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

export default function AlertsPage() {
  const { liveAlerts, ackedAlerts, acknowledgeAlert } = useFarmData();
  const { lang, t } = useLanguage();
  const a = t.alerts;

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{a.title}</h1>
          <p className="page-subtitle">{a.subtitle}</p>
        </div>
      </div>

      <div className="stack-list">
        {liveAlerts.map((item) => {
          const isAcked = ackedAlerts.includes(item.id);
          const badgeClass =
            item.severity === "high" ? "badge-red" : item.severity === "med" ? "badge-amber" : "badge-green";
          const severityLabel =
            item.severity === "high" ? a.severityHigh : item.severity === "med" ? a.severityMed : a.severityLow;

          return (
            <div key={item.id} className="card task-row">
              <div className="alert-left">
                <span className="alert-icon">{item.icon}</span>
                <div>
                  <span className={`badge ${badgeClass}`}>{severityLabel}</span>
                  <p className="task-title">{lang === "hi" ? item.hi : item.en}</p>
                </div>
              </div>
              <button
                type="button"
                className={`btn ${isAcked ? "btn-outline" : "btn-primary"}`}
                onClick={() => acknowledgeAlert(item.id)}
              >
                {isAcked ? `✓ ${a.acknowledged}` : a.acknowledge}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
