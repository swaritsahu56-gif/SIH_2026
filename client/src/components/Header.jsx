import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import {
  buildFarmIntroScript,
  speakFarmIntro,
  stopFarmVoice,
} from "../utils/farmVoiceScript";
import "./Header.css";

export default function Header({ onMenuToggle }) {
  const { user } = useAuth();
  const { weather, plots, liveAlerts, unackedCount } = useFarmData();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const curTemp = weather?.current?.temp ?? "--";
  const curIcon = weather?.current?.icon ?? "🌤️";
  const condKey = weather?.current?.conditionKey;
  const condText = condKey ? t.weatherMod[condKey] : t.header.partlyCloudy;

  useEffect(() => () => stopFarmVoice(), []);

  const toggleVoiceIntro = () => {
    if (speaking || loadingVoice) {
      stopFarmVoice();
      setLoadingVoice(false);
      setSpeaking(false);
      return;
    }
    const script = buildFarmIntroScript({ user, weather, plots, liveAlerts, lang: "hi" });
    speakFarmIntro({
      script,
      lang: "hi",
      onLoading: setLoadingVoice,
      onStart: () => setSpeaking(true),
      onEnd: () => {
        setLoadingVoice(false);
        setSpeaking(false);
      },
    });
  };

  return (
    <header className="app-header">
      <button type="button" className="menu-btn" onClick={onMenuToggle} aria-label="Menu">
        ☰
      </button>

      <div className="header-right">
        <button
          type="button"
          className="header-location header-loc-btn"
          onClick={() => navigate("/app/settings")}
          title={t.settings.profileTitle}
        >
          <span className="loc-icon">📍</span>
          <div>
            <strong>{user?.location || "Set Location"}</strong>
            <small>{user?.coords || ""}</small>
          </div>
        </button>

        <div className="header-weather">
          <span>{curIcon}</span>
          <div>
            <strong>{curTemp}°C</strong>
            <small>{condText}</small>
          </div>
        </div>

        <button
          type="button"
          className={`notif-btn ${speaking ? "voice-active" : ""}`}
          onClick={toggleVoiceIntro}
          title={t.header.voiceIntroTip}
          aria-label={t.header.voiceIntroTip}
        >
          {speaking || loadingVoice ? "⏹" : "👩‍🌾"}
        </button>

        <button
          type="button"
          className="notif-btn"
          onClick={() => navigate("/app/alerts")}
          aria-label="Alerts"
        >
          🔔
          {unackedCount > 0 && <span className="notif-badge">{unackedCount}</span>}
        </button>
      </div>
    </header>
  );
}
