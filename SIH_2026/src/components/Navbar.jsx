import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "../i18n/LanguageContext";
import "./Navbar.css";

export default function Navbar({ appMode = false }) {
  const { t, clearLang, lang } = useLanguage();
  const location = useLocation();

  const appLinks = [
    { to: "/app/dashboard", label: t.nav.dashboard, icon: "📊" },
    { to: "/app/crop", label: t.nav.crop, icon: "🌾" },
    { to: "/app/weather", label: t.nav.weather, icon: "🌦️" },
    { to: "/app/precision", label: t.nav.precision, icon: "💧" },
    { to: "/app/chatbot", label: t.nav.chatbot, icon: "💬" },
  ];

  return (
    <nav className={`navbar ${appMode ? "navbar-app" : ""}`}>
      <div className="navbar-inner container">
        <Link to="/home" className="navbar-brand">
          <span>🌾</span>
          <span>AgriCopilot</span>
        </Link>

        {appMode ? (
          <div className="navbar-app-links">
            {appLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`nav-link ${location.pathname === link.to ? "active" : ""}`}
              >
                <span>{link.icon}</span>
                <span className="nav-label">{link.label}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="navbar-actions">
            <Link to="/app/dashboard" className="btn btn-primary btn-sm">
              {t.nav.launchApp}
            </Link>
          </div>
        )}

        <div className="navbar-meta">
          <span className="lang-badge">{lang === "hi" ? "हिं" : "EN"}</span>
          <button className="lang-switch" onClick={clearLang} title={t.nav.changeLang}>
            🌐
          </button>
        </div>
      </div>
    </nav>
  );
}
