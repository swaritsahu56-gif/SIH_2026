import { useState } from "react";
import { Link } from "react-router-dom";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      resolve({
        dataUrl,
        base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function CropMonitoringPage() {
  const { apiHealth } = useFarmData();
  const { lang, t } = useLanguage();
  const c = t.crop;

  const [imageName, setImageName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [imagePayload, setImagePayload] = useState(null);
  const [cropName, setCropName] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    setResult(null);
    setImageName(file.name);
    const { dataUrl, base64 } = await fileToBase64(file);
    setPreviewUrl(dataUrl);
    setImagePayload({ base64, mimeType: file.type || "image/jpeg" });
  };

  const handleAnalyze = async () => {
    if (!imagePayload) return;
    setAnalyzing(true);
    setErrorMsg("");
    setResult(null);

    try {
      const res = await fetch("/api/crop-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: imagePayload.base64,
          mimeType: imagePayload.mimeType,
          cropName: cropName.trim(),
          lang: lang || "en",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Error ${res.status}`);
      }
      setResult(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
          <p className="page-subtitle">{c.uploadHint}</p>
        </div>
        {result && (
          <span className={`badge ${result.healthy ? "badge-green" : "badge-amber"}`}>
            {c.healthScore}: {result.healthScore}%
          </span>
        )}
      </div>

      {!apiHealth.aiConfigured && (
        <div className="alert-banner warn setup-banner">
          <span>⚠️ {c.noKeyBanner}</span>
          <Link to="/app/settings" className="btn btn-outline btn-compact">
            {t.sidebar.configureApi}
          </Link>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title">{c.upload}</h2>
          <label className="upload-box">
            <input type="file" accept="image/*" onChange={handleFileChange} hidden />
            <span className="upload-icon">📷</span>
            <strong>{imageName || c.upload}</strong>
            <small>{c.uploadHint}</small>
          </label>

          {previewUrl && (
            <img src={previewUrl} alt="Crop preview" className="crop-preview-img" />
          )}

          <div className="stack-list" style={{ marginTop: "1rem" }}>
            <label className="form-field">
              <span>{c.cropInputLabel}</span>
              <input
                type="text"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                placeholder={c.cropInputPlaceholder}
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!imagePayload || analyzing}
              onClick={handleAnalyze}
            >
              {analyzing ? c.analyzing : c.detect}
            </button>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">{c.result}</h2>
          {analyzing ? (
            <p className="analyzing-text">⏳ {c.analyzing}</p>
          ) : errorMsg ? (
            <div className="form-error">{errorMsg}</div>
          ) : result ? (
            <div className="stack-list">
              <div className={`alert-banner ${result.healthy ? "ok" : "warn"}`}>
                <strong>
                  {result.cropDetected ? `${result.cropDetected} — ` : ""}
                  {result.diseaseName || (result.healthy ? "Healthy" : "Issue detected")}
                </strong>
                <p style={{ marginTop: "0.35rem" }}>{result.diagnosis}</p>
              </div>
              <div className="metric-pair">
                <span>{c.healthScore}</span>
                <strong>{result.healthScore}%</strong>
              </div>
              <div className="metric-pair">
                <span>{c.severity}</span>
                <strong>{result.severity}</strong>
              </div>
              <div className="metric-pair">
                <span>{c.confidence}</span>
                <strong>{result.confidence}%</strong>
              </div>
              {Array.isArray(result.treatmentSteps) && result.treatmentSteps.length > 0 && (
                <div className="action-box">
                  <small>{c.treatmentTitle}</small>
                  <ul className="treatment-list">
                    {result.treatmentSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="muted-block">{c.uploadPrompt}</p>
          )}
        </div>
      </div>
    </div>
  );
}
