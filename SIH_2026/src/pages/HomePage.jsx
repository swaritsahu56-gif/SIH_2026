import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { useLanguage } from "../i18n/LanguageContext";
import "./PublicPages.css";

const FEATURE_ITEMS = [
  { icon: "🛰️", key: "cropHealth" },
  { icon: "🌦️", key: "weather" },
  { icon: "💧", key: "irrigation" },
  { icon: "🧪", key: "fertilizer" },
  { icon: "🔬", key: "disease" },
  { icon: "📍", key: "gps" },
  { icon: "📊", key: "analytics" },
  { icon: "🔔", key: "alerts" },
  { icon: "💬", key: "chatbot" },
  { icon: "🌾", key: "yield" },
];

const TECH_STACK = ["React 19", "Vite", "Satellite NDVI", "Weather API", "AI Disease Vision", "Multilingual NLP"];

export default function HomePage({ onReplayIntro }) {
  const { t } = useLanguage();
  const l = t.landing;

  return (
    <div className="landing-page">
      <Navbar />

      <section className="hero-section">
        <div className="container hero-inner">
          <span className="badge badge-green hero-anim-1">{l.badge}</span>
          <h1 className="hero-anim-2">{l.heroTitle}</h1>
          <p className="hero-subtitle hero-anim-3">{l.heroSubtitle}</p>
          <div className="hero-actions hero-anim-4">
            <Link to="/app/dashboard" className="btn btn-primary">
              {l.cta} →
            </Link>
            <Link to="/login" className="btn btn-outline">
              {t.login.title}
            </Link>
            {onReplayIntro && (
              <button type="button" className="btn btn-outline" onClick={onReplayIntro}>
                ✨ {l.replayIntro}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="container grid-2">
          <div className="card">
            <h2 className="section-heading">⚠️ {l.problemTitle}</h2>
            <p className="section-text">{l.problemText}</p>
          </div>
          <div className="card solution-card">
            <h2 className="section-heading">💡 {l.solutionTitle}</h2>
            <p className="section-text">{l.solutionText}</p>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="container">
          <h2 className="section-title">{l.featuresTitle}</h2>
          <div className="features-grid">
            {FEATURE_ITEMS.map((item) => (
              <div key={item.key} className="card feature-card">
                <span className="feature-icon">{item.icon}</span>
                <p>{t.features[item.key]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section alt-bg">
        <div className="container">
          <h2 className="section-title">{l.howTitle}</h2>
          <div className="grid-4">
            {l.howSteps.map((step, idx) => (
              <div key={step} className="card step-card">
                <span className="step-num">0{idx + 1}</span>
                <p>{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="container grid-2">
          <div className="card">
            <h2 className="section-heading">🛠️ {l.techTitle}</h2>
            <div className="chip-list">
              {TECH_STACK.map((tech) => (
                <span key={tech} className="badge badge-green">
                  {tech}
                </span>
              ))}
            </div>
          </div>
          <div className="card">
            <h2 className="section-heading">👥 {l.teamTitle}</h2>
            <p className="team-name">{l.teamName}</p>
            <p className="section-text">{l.college}</p>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="container">
          <p>🌾 AgriCopilot · {l.footer}</p>
        </div>
      </footer>
    </div>
  );
}
