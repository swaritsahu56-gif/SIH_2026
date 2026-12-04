import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import "./IntroSplash.css";

export default function IntroSplash({ onDone }) {
  const { lang, t } = useLanguage();
  const [exiting, setExiting] = useState(false);

  const finishIntro = useCallback(() => {
    sessionStorage.setItem("agri-intro-seen", "1");
    onDone?.();
  }, [onDone]);

  const handleSkip = useCallback(() => {
    setExiting(true);
    setTimeout(finishIntro, 350);
  }, [finishIntro]);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setExiting(true), 2400);
    const doneTimer = setTimeout(finishIntro, 2950);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [finishIntro]);

  return (
    <div
      className={`intro-splash ${exiting ? "is-exiting" : ""}`}
      role="dialog"
      aria-label="AgriCopilot Intro"
    >
      <div className="intro-glow intro-glow-1" />
      <div className="intro-glow intro-glow-2" />

      <button type="button" className="intro-skip-btn" onClick={handleSkip}>
        {t.landing.skipIntro} →
      </button>

      <div className="intro-center">
        <div className="intro-emblem-wrap">
          <div className="intro-orbit-ring" />
          <div className="intro-orbit-ring intro-orbit-ring-2" />
          <svg
            className="intro-sprout-svg"
            viewBox="0 0 80 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="40" cy="40" r="34" stroke="rgba(181, 228, 198, 0.35)" strokeWidth="1.5" />
            <path
              className="intro-draw-stem"
              d="M40 60V28"
              stroke="#86efac"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              className="intro-draw-leaf-left"
              d="M40 42C29 42 22 35 22 25C32 25 40 31 40 42Z"
              stroke="#4ade80"
              strokeWidth="3"
              strokeLinejoin="round"
              fill="rgba(74, 222, 128, 0.22)"
            />
            <path
              className="intro-draw-leaf-right"
              d="M40 36C51 36 58 29 58 19C48 19 40 25 40 36Z"
              stroke="#bbf7d0"
              strokeWidth="3"
              strokeLinejoin="round"
              fill="rgba(187, 247, 208, 0.25)"
            />
            <path
              className="intro-draw-ground"
              d="M24 60H56"
              stroke="#bbf7d0"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <span className="intro-badge">{t.landing.badge}</span>
        <h1 className="intro-brand">AgriCopilot</h1>
        <p className="intro-tagline">
          {lang === "hi"
            ? "किसानों का स्मार्ट AI साथी · सटीक खेती और मौसम सलाह"
            : "AI-Powered Precision Agriculture for Indian Farmers"}
        </p>

        <div className="intro-progress-track">
          <div className="intro-progress-bar" />
        </div>

        <small className="intro-team">
          {t.landing.teamName} · {t.landing.college}
        </small>
      </div>
    </div>
  );
}
