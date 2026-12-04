import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./Sidebar.css";

const navItems = [
  { to: "/app/dashboard", icon: "📊", key: "dashboard" },
  { to: "/app/crop", icon: "🌾", key: "crop" },
  { to: "/app/weather", icon: "🌦️", key: "weatherInsights" },
  { to: "/app/field-map", icon: "📍", key: "fieldMap" },
  { to: "/app/precision", icon: "💧", key: "precision" },
  { to: "/app/soil-health", icon: "🧪", key: "soilHealth" },
  { to: "/app/crop-calendar", icon: "📅", key: "cropCalendar" },
  { to: "/app/recommendations", icon: "💡", key: "recommendations" },
  { to: "/app/alerts", icon: "🔔", key: "alerts" },
  { to: "/app/chatbot", icon: "💬", key: "aiAssistant" },
  { to: "/app/market", icon: "📈", key: "marketPrices" },
  { to: "/app/profit", icon: "🧮", key: "profitCalculator" },
  { to: "/app/settings", icon: "⚙️", key: "settings" },
];

export default function Sidebar({ collapsed }) {
  const { user, logout } = useAuth();
  const { apiHealth } = useFarmData();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const s = t.sidebar;

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-top">
        <div className="sidebar-brand">
          <span className="brand-icon">🌿</span>
          {!collapsed && (
            <div>
              <strong>AgriCopilot</strong>
              <small>{s.tagline}</small>
            </div>
          )}
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
            title={s[item.key]}
          >
            <span className="link-icon">{item.icon}</span>
            {!collapsed && <span>{s[item.key]}</span>}
          </NavLink>
        ))}
      </nav>

      {!collapsed && (
        <div className="premium-card">
          <strong>{apiHealth.aiConfigured ? `AI: ${apiHealth.aiProvider?.toUpperCase()}` : s.apiSetupTitle}</strong>
          <p>{apiHealth.aiConfigured ? s.apiReadyDesc : s.apiSetupDesc}</p>
          <button type="button" onClick={() => navigate("/app/settings")}>
            {apiHealth.aiConfigured ? s.settings : s.configureApi}
          </button>
        </div>
      )}

      <div className="sidebar-user">
        <div className="user-avatar">{user?.name?.charAt(0) || "S"}</div>
        {!collapsed && (
          <div className="user-info">
            <strong>{user?.name}</strong>
            <span>{user?.role || s.farmer}</span>
          </div>
        )}
        {!collapsed && (
          <button type="button" className="logout-btn" onClick={logout} title={s.logout}>
            ⏻
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="sidebar-team">
          <small>{t.landing.teamName}</small>
          <small>{t.landing.college}</small>
        </div>
      )}
    </aside>
  );
}
