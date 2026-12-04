import { useLanguage } from "../i18n/LanguageContext";
import "./PublicPages.css";

export default function LanguageSelectPage() {
  const { setLang, t } = useLanguage();

  return (
    <div className="lang-screen">
      <div className="lang-card card">
        <div className="lang-logo">🌾</div>
        <span className="badge badge-green">{t.landing.badge}</span>
        <h1>{t.langSelect.title}</h1>
        <p className="page-subtitle">{t.langSelect.subtitle}</p>
        <div className="lang-options">
          <button type="button" className="btn btn-primary" onClick={() => setLang("en")}>
            English
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setLang("hi")}>
            हिंदी (Hindi)
          </button>
        </div>
      </div>
    </div>
  );
}
