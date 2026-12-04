import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

function formatDayLabel(isoDate, isToday, todayLabel, lang) {
  if (isToday) return todayLabel;
  try {
    const dt = new Date(`${isoDate}T00:00:00`);
    return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
      weekday: "short",
      day: "numeric",
    }).format(dt);
  } catch {
    return isoDate;
  }
}

export default function WeatherPage() {
  const { weather, weatherLoading, weatherError, refreshWeather } = useFarmData();
  const { lang, t } = useLanguage();
  const w = t.weatherMod;

  const cur = weather?.current;
  const currentCards = [
    { label: w.temp, value: cur ? `${cur.temp}°C` : "--", icon: "🌡️" },
    { label: w.humidity, value: cur ? `${cur.humidity}%` : "--", icon: "💧" },
    { label: w.rain, value: cur ? `${cur.rainProb}%` : "--", icon: "🌧️" },
    { label: w.wind, value: cur ? `${cur.windSpeed} km/h` : "--", icon: "💨" },
  ];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{w.title}</h1>
          <p className="page-subtitle">
            {w.current} · {weather?.provider || "open-meteo"}
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={refreshWeather} disabled={weatherLoading}>
          {weatherLoading ? w.loading : `🔄 ${w.refresh}`}
        </button>
      </div>

      {weatherError && <div className="form-error">{weatherError}</div>}

      <div className="grid-4">
        {currentCards.map((item) => (
          <div key={item.label} className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{item.label}</span>
              <span className="kpi-icon">{item.icon}</span>
            </div>
            <strong className="kpi-value">{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="card">
        <h2 className="card-title">{w.forecast}</h2>
        <div className="forecast-grid">
          {(weather?.forecast || []).map((f) => (
            <div key={f.date} className="forecast-day">
              <strong>{formatDayLabel(f.date, f.isToday, w.today, lang)}</strong>
              <span className="forecast-icon">{f.icon}</span>
              <span className="forecast-temp">{f.tempMax}° / {f.tempMin}°</span>
              <small className="muted-inline">
                {w[f.conditionKey] || w.partly} · {f.rainProb}%
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
