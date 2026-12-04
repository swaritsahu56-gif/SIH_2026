import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import {
  buildFarmIntroScript,
  isSpeechSupported,
  pickFemaleVoice,
  speakFarmIntro,
  stopFarmVoice,
} from "../utils/farmVoiceScript";
import "./FarmVoiceBriefing.css";

export default function FarmVoiceBriefing() {
  const { user } = useAuth();
  const { apiHealth, weather, plots, liveAlerts } = useFarmData();
  const { t } = useLanguage();
  const vi = t.voiceIntro;

  const [voiceLang, setVoiceLang] = useState("hi");
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const [, setVoicesVersion] = useState(0);

  const speechSupported = isSpeechSupported();

  useEffect(() => {
    if (!speechSupported) return () => stopFarmVoice();
    const handleVoicesChanged = () => setVoicesVersion((v) => v + 1);
    window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesChanged);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesChanged);
      stopFarmVoice();
    };
  }, [speechSupported]);

  const { voice: browserVoice } = pickFemaleVoice(voiceLang);
  const activeVoiceBadge = apiHealth.aiConfigured
    ? "Gemini Female (Aoede)"
    : browserVoice?.name || "";

  const script = useMemo(
    () => buildFarmIntroScript({ user, weather, plots, liveAlerts, lang: voiceLang }),
    [user, weather, plots, liveAlerts, voiceLang]
  );

  const handleStop = () => {
    stopFarmVoice();
    setLoadingAudio(false);
    setSpeaking(false);
  };

  const handlePlay = () => {
    setVoiceError("");
    speakFarmIntro({
      script,
      lang: voiceLang,
      onLoading: setLoadingAudio,
      onStart: () => setSpeaking(true),
      onEnd: () => {
        setLoadingAudio(false);
        setSpeaking(false);
      },
      onError: (msg) => setVoiceError(msg),
    });
  };

  const switchVoiceLang = (nextLang) => {
    if (speaking || loadingAudio) handleStop();
    setVoiceError("");
    setVoiceLang(nextLang);
  };

  return (
    <div className="card voice-brief-card">
      <div className="voice-brief-main">
        <div className="voice-brief-left">
          <div className={`voice-orb ${speaking ? "active" : ""}`}>
            {speaking ? "🔊" : "👩‍🌾"}
          </div>
          <div>
            <div className="voice-title-row">
              <strong>{vi.title}</strong>
              {activeVoiceBadge && (
                <span className="badge badge-green">👩 {activeVoiceBadge}</span>
              )}
              {loadingAudio && <span className="badge badge-amber">{vi.loading}</span>}
              {speaking && <span className="badge badge-blue">{vi.speaking}</span>}
            </div>
            <p className="muted-inline">{vi.subtitle}</p>
          </div>
        </div>

        <div className="voice-brief-actions">
          <div className="filter-tabs">
            <button
              type="button"
              className={`btn btn-compact ${voiceLang === "hi" ? "btn-primary" : "btn-outline"}`}
              onClick={() => switchVoiceLang("hi")}
            >
              {vi.voiceLangHi}
            </button>
            <button
              type="button"
              className={`btn btn-compact ${voiceLang === "en" ? "btn-primary" : "btn-outline"}`}
              onClick={() => switchVoiceLang("en")}
            >
              {vi.voiceLangEn}
            </button>
          </div>

          {speaking || loadingAudio ? (
            <button type="button" className="btn btn-outline" onClick={handleStop}>
              ⏹ {vi.stopBtn}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handlePlay}>
              ▶ {vi.playBtn}
            </button>
          )}

          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setShowTranscript((prev) => !prev)}
          >
            {showTranscript ? vi.hideScript : vi.showScript}
          </button>

          <Link to="/app/chatbot" className="btn btn-outline">
            💬 {vi.askFollowup}
          </Link>
        </div>
      </div>

      {voiceError && <div className="form-error" style={{ marginTop: "0.75rem" }}>⚠️ {voiceError}</div>}
      {showTranscript && <p className="voice-transcript">{script}</p>}
    </div>
  );
}
