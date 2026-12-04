import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import Navbar from "../components/Navbar";
import "./PublicPages.css";

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState("swarit@farmer.com");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");

  if (isAuthenticated) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!login(email, password)) {
      setError(t.login.error);
      return;
    }
    navigate("/app/dashboard", { replace: true });
  };

  const fillDemo = () => {
    setEmail("swarit@farmer.com");
    setPassword("demo1234");
    setError("");
  };

  return (
    <div className="landing-page">
      <Navbar />
      <div className="login-wrapper">
        <form className="card login-card" onSubmit={handleSubmit}>
          <div className="login-head">
            <span className="lang-logo">🌿</span>
            <h1>{t.login.title}</h1>
            <p className="page-subtitle">{t.login.subtitle}</p>
          </div>

          {error && <div className="form-error">{error}</div>}

          <label className="form-field">
            <span>{t.login.email}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="swarit@farmer.com"
            />
          </label>

          <label className="form-field">
            <span>{t.login.password}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>

          <button type="submit" className="btn btn-primary full-width">
            {t.login.submit}
          </button>

          <button type="button" className="btn btn-outline full-width" onClick={fillDemo}>
            {t.login.demoBtn}
          </button>

          <p className="demo-hint">{t.login.demoHint}</p>
          <Link to="/home" className="back-link">
            ← {t.login.backHome}
          </Link>
        </form>
      </div>
    </div>
  );
}
