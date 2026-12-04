import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

export default function SettingsPage() {
  const { user, updateProfile, logout } = useAuth();
  const {
    apiHealth,
    refreshHealth,
    notifPrefs,
    toggleNotifPref,
    setFarmLocation,
    detectCurrentLocation,
    locationLoading,
    locationError,
  } = useFarmData();
  const { lang, setLang, t } = useLanguage();
  const s = t.settings;

  const [nameDraft, setNameDraft] = useState(null);
  const [locationDraft, setLocationDraft] = useState(null);
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState([]);
  const [savedNotice, setSavedNotice] = useState(false);

  const nameValue = nameDraft ?? user?.name ?? "";
  const locationValue = locationDraft ?? user?.location ?? "";

  const handleSaveProfile = (e) => {
    e.preventDefault();
    updateProfile({
      name: nameValue.trim() || user?.name,
      location: locationValue.trim() || user?.location,
    });
    setNameDraft(null);
    setLocationDraft(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleSearchCity = async () => {
    if (!cityQuery.trim()) return;
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(cityQuery.trim())}`);
    if (res.ok) {
      const data = await res.json();
      setCityResults(data.results || []);
    }
  };

  const applyCity = (item) => {
    setLocationDraft(null);
    setFarmLocation({ name: item.name, lat: item.lat, lon: item.lon });
    setCityResults([]);
    setCityQuery("");
  };

  const handleDetectGps = async () => {
    setLocationDraft(null);
    await detectCurrentLocation();
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{s.title}</h1>
          <p className="page-subtitle">{s.subtitle}</p>
        </div>
      </div>

      <div className="card">
        <div className="page-header">
          <div>
            <h2 className="card-title">{s.apiTitle}</h2>
            <p className="muted-inline">{s.apiInstructions}</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={refreshHealth}>
            🔄 {s.apiCheckBtn}
          </button>
        </div>
        <div className="grid-3" style={{ marginTop: "1rem" }}>
          <div className="metric-pair">
            <span>AI Vision & Chat</span>
            <span className={`badge ${apiHealth.aiConfigured ? "badge-green" : "badge-amber"}`}>
              {apiHealth.aiConfigured ? `Connected (${apiHealth.aiProvider})` : "Needs GEMINI_API_KEY / OPENAI_API_KEY"}
            </span>
          </div>
          <div className="metric-pair">
            <span>Weather API</span>
            <span className="badge badge-green">Live ({apiHealth.weatherProvider})</span>
          </div>
          <div className="metric-pair">
            <span>Agmarknet Mandi</span>
            <span className={`badge ${apiHealth.mandiConfigured ? "badge-green" : "badge-amber"}`}>
              {apiHealth.mandiConfigured ? "Live Feed" : "Optional DATA_GOV_IN_API_KEY"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <form className="card stack-list" onSubmit={handleSaveProfile}>
          <h2 className="card-title">{s.profileTitle}</h2>

          {locationError && <div className="form-error">{locationError}</div>}

          <label className="form-field">
            <span>{s.nameLabel}</span>
            <input type="text" value={nameValue} onChange={(e) => setNameDraft(e.target.value)} />
          </label>
          <div className="metric-pair">
            <span>{s.emailLabel}</span>
            <strong>{user?.email}</strong>
          </div>
          <label className="form-field">
            <span>{s.locationLabel} ({user?.coords})</span>
            <input type="text" value={locationValue} onChange={(e) => setLocationDraft(e.target.value)} />
          </label>

          <div className="chat-input-row">
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder={s.searchCityPlaceholder}
            />
            <button type="button" className="btn btn-outline" onClick={handleSearchCity}>
              {s.searchBtn}
            </button>
          </div>

          {cityResults.length > 0 && (
            <div className="stack-list">
              {cityResults.map((item) => (
                <button
                  key={`${item.lat}-${item.lon}`}
                  type="button"
                  className="btn btn-outline"
                  onClick={() => applyCity(item)}
                >
                  📍 {item.name}
                </button>
              ))}
            </div>
          )}

          <div className="sample-actions">
            <button type="submit" className="btn btn-primary">
              {savedNotice ? `✓ ${s.savedToast}` : s.saveProfile}
            </button>
            <button type="button" className="btn btn-outline" onClick={handleDetectGps} disabled={locationLoading}>
              📍 {locationLoading ? "..." : s.detectGps}
            </button>
            <button type="button" className="btn btn-outline" onClick={logout}>
              {s.signOut}
            </button>
          </div>
        </form>

        <div className="card">
          <h2 className="card-title">{s.languageTitle}</h2>
          <div className="sample-actions">
            <button
              type="button"
              className={`btn ${lang !== "hi" ? "btn-primary" : "btn-outline"}`}
              onClick={() => setLang("en")}
            >
              English
            </button>
            <button
              type="button"
              className={`btn ${lang === "hi" ? "btn-primary" : "btn-outline"}`}
              onClick={() => setLang("hi")}
            >
              हिंदी (Hindi)
            </button>
          </div>

          <h2 className="card-title" style={{ marginTop: "1.5rem" }}>{s.notifTitle}</h2>
          <div className="stack-list">
            <label className="toggle-row">
              <span>{s.smsAlerts}</span>
              <input type="checkbox" checked={notifPrefs.sms} onChange={() => toggleNotifPref("sms")} />
            </label>
            <label className="toggle-row">
              <span>{s.pestPush}</span>
              <input type="checkbox" checked={notifPrefs.pest} onChange={() => toggleNotifPref("pest")} />
            </label>
            <label className="toggle-row">
              <span>{s.mandiUpdates}</span>
              <input type="checkbox" checked={notifPrefs.mandi} onChange={() => toggleNotifPref("mandi")} />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
