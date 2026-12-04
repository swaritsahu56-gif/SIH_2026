import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

// Recommended NPK (kg/ha) baseline per crop
const CROP_NPK_TARGETS = {
  Wheat: { n: 120, p: 60, k: 40 },
  Rice: { n: 120, p: 60, k: 60 },
  Cotton: { n: 100, p: 50, k: 50 },
  Mustard: { n: 80, p: 40, k: 30 },
  Potato: { n: 150, p: 80, k: 100 },
  Maize: { n: 120, p: 60, k: 40 },
};

// Standard Indian subsidized MRP per bag
const BAG_PRICE = {
  urea45kg: 266.5,
  dap50kg: 1350,
  mop50kg: 1700,
};

function readStoredShc() {
  try {
    const raw = localStorage.getItem("agri-shc-inputs");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function classifyNutrient(value, lowMax, highMin) {
  if (value < lowMax) return "low";
  if (value > highMin) return "high";
  return "medium";
}

function adjustByLevel(targetKgHa, level) {
  if (level === "low") return targetKgHa * 1.25;
  if (level === "high") return targetKgHa * 0.75;
  return targetKgHa;
}

export default function SoilHealthPage() {
  const { plots } = useFarmData();
  const { t } = useLanguage();
  const sh = t.soilHealth;
  const navigate = useNavigate();

  const stored = readStoredShc();
  const [selectedPlotId, setSelectedPlotId] = useState(stored?.plotId || plots[0]?.id || "custom");
  const [crop, setCrop] = useState(stored?.crop || plots[0]?.crop || "Wheat");
  const [acresInput, setAcresInput] = useState(String(stored?.acres ?? plots[0]?.areaAcres ?? 5.5));
  const [nInput, setNInput] = useState(String(stored?.n ?? 210));
  const [pInput, setPInput] = useState(String(stored?.p ?? 16));
  const [kInput, setKInput] = useState(String(stored?.k ?? 185));
  const [phInput, setPhInput] = useState(String(stored?.ph ?? 7.3));
  const [ocInput, setOcInput] = useState(String(stored?.oc ?? 0.45));
  const [savedToast, setSavedToast] = useState(false);

  const safeNum = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  const acres = Math.max(0.1, safeNum(acresInput, 1));
  const ha = acres * 0.404686;
  const nVal = safeNum(nInput);
  const pVal = safeNum(pInput);
  const kVal = safeNum(kInput);
  const phVal = safeNum(phInput, 7.0);
  const ocVal = safeNum(ocInput, 0.5);

  const nStatus = classifyNutrient(nVal, 280, 560);
  const pStatus = classifyNutrient(pVal, 10, 25);
  const kStatus = classifyNutrient(kVal, 110, 280);
  const ocStatus = classifyNutrient(ocVal, 0.5, 0.75);
  const phStatus = phVal < 6.5 ? "acidic" : phVal > 7.5 ? "alkaline" : "neutral";

  const target = CROP_NPK_TARGETS[crop] || CROP_NPK_TARGETS.Wheat;
  const reqNKgHa = adjustByLevel(target.n, nStatus);
  const reqPKgHa = adjustByLevel(target.p, pStatus);
  const reqKKgHa = adjustByLevel(target.k, kStatus);

  const totalNKg = reqNKgHa * ha;
  const totalPKg = reqPKgHa * ha;
  const totalKKg = reqKKgHa * ha;

  // DAP (18-46-0) supplies P2O5 first, and provides 18% N credit
  const dapKg = totalPKg / 0.46;
  const nFromDap = dapKg * 0.18;
  const remainingNKg = Math.max(0, totalNKg - nFromDap);
  const ureaKg = remainingNKg / 0.46;
  const mopKg = totalKKg / 0.6;

  const ureaBags = Math.ceil(ureaKg / 45);
  const dapBags = Math.ceil(dapKg / 50);
  const mopBags = Math.ceil(mopKg / 50);

  const estimatedCost = Math.round(
    ureaBags * BAG_PRICE.urea45kg + dapBags * BAG_PRICE.dap50kg + mopBags * BAG_PRICE.mop50kg
  );

  const handlePlotChange = (id) => {
    setSelectedPlotId(id);
    if (id === "custom") return;
    const plot = plots.find((pl) => pl.id === id);
    if (!plot) return;
    setAcresInput(String(plot.areaAcres));
    setCrop(CROP_NPK_TARGETS[plot.crop] ? plot.crop : "Wheat");
  };

  const persistShcAndCost = () => {
    localStorage.setItem(
      "agri-shc-inputs",
      JSON.stringify({
        plotId: selectedPlotId,
        crop,
        acres,
        n: nVal,
        p: pVal,
        k: kVal,
        ph: phVal,
        oc: ocVal,
        estimatedCost,
      })
    );
  };

  const handleSave = () => {
    persistShcAndCost();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const handleSendToProfit = () => {
    persistShcAndCost();
    navigate("/app/profit", {
      state: { shcFertilizerCost: estimatedCost, shcCrop: crop, shcAcres: acres },
    });
  };

  const statusBadge = (status) => {
    if (status === "low" || status === "acidic" || status === "alkaline") return "badge-amber";
    if (status === "high") return "badge-blue";
    return "badge-green";
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{sh.title}</h1>
          <p className="page-subtitle">{sh.subtitle}</p>
        </div>
        <div className="header-badges">
          <button type="button" className="btn btn-outline" onClick={handleSave}>
            {savedToast ? `✓ ${sh.saved}` : sh.saveBtn}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSendToProfit}>
            🧮 {sh.sendToProfit}
          </button>
        </div>
      </div>

      <div className="grid-4">
        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{sh.ureaLabel}</span>
            <span className="kpi-icon">⚪</span>
          </div>
          <strong className="kpi-value">{ureaBags} {sh.bagsUnit}</strong>
          <small className="muted-inline">{Math.round(ureaKg)} kg (45 kg/{sh.bag})</small>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{sh.dapLabel}</span>
            <span className="kpi-icon">🟤</span>
          </div>
          <strong className="kpi-value">{dapBags} {sh.bagsUnit}</strong>
          <small className="muted-inline">{Math.round(dapKg)} kg (50 kg/{sh.bag})</small>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{sh.mopLabel}</span>
            <span className="kpi-icon">🔴</span>
          </div>
          <strong className="kpi-value">{mopBags} {sh.bagsUnit}</strong>
          <small className="muted-inline">{Math.round(mopKg)} kg (50 kg/{sh.bag})</small>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{sh.estCost}</span>
            <span className="kpi-icon">💰</span>
          </div>
          <strong className="kpi-value">₹{estimatedCost.toLocaleString("en-IN")}</strong>
          <small className="muted-inline">₹{Math.round(estimatedCost / acres).toLocaleString("en-IN")} / acre</small>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-list">
          <h2 className="card-title">{sh.cardInputsTitle}</h2>

          <div className="grid-2">
            <label className="form-field">
              <span>{sh.plotLabel}</span>
              <select
                className="select-input"
                value={selectedPlotId}
                onChange={(e) => handlePlotChange(e.target.value)}
              >
                {plots.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name} ({pl.areaAcres} {t.dashboard.acresUnit})
                  </option>
                ))}
                <option value="custom">{sh.customOption}</option>
              </select>
            </label>

            <label className="form-field">
              <span>{sh.cropLabel}</span>
              <select
                className="select-input"
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
              >
                {Object.keys(CROP_NPK_TARGETS).map((cKey) => (
                  <option key={cKey} value={cKey}>
                    {cKey}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid-3">
            <label className="form-field">
              <span>{sh.areaLabel}</span>
              <input
                type="number"
                step="0.5"
                min="0.1"
                value={acresInput}
                onChange={(e) => setAcresInput(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>{sh.phLabel}</span>
              <input
                type="number"
                step="0.1"
                min="3"
                max="10"
                value={phInput}
                onChange={(e) => setPhInput(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>{sh.ocLabel}</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="5"
                value={ocInput}
                onChange={(e) => setOcInput(e.target.value)}
              />
            </label>
          </div>

          <div className="grid-3">
            <label className="form-field">
              <span>N (kg/ha)</span>
              <input type="number" min="0" value={nInput} onChange={(e) => setNInput(e.target.value)} />
            </label>
            <label className="form-field">
              <span>P (kg/ha)</span>
              <input type="number" min="0" value={pInput} onChange={(e) => setPInput(e.target.value)} />
            </label>
            <label className="form-field">
              <span>K (kg/ha)</span>
              <input type="number" min="0" value={kInput} onChange={(e) => setKInput(e.target.value)} />
            </label>
          </div>
        </div>

        <div className="card stack-list">
          <h2 className="card-title">{sh.diagnosisTitle}</h2>

          <div className="metric-pair">
            <span>{sh.nitrogen} ({nVal} kg/ha)</span>
            <span className={`badge ${statusBadge(nStatus)}`}>{sh.levels[nStatus]}</span>
          </div>
          <div className="metric-pair">
            <span>{sh.phosphorus} ({pVal} kg/ha)</span>
            <span className={`badge ${statusBadge(pStatus)}`}>{sh.levels[pStatus]}</span>
          </div>
          <div className="metric-pair">
            <span>{sh.potassium} ({kVal} kg/ha)</span>
            <span className={`badge ${statusBadge(kStatus)}`}>{sh.levels[kStatus]}</span>
          </div>
          <div className="metric-pair">
            <span>{sh.organicCarbon} ({ocVal}%)</span>
            <span className={`badge ${statusBadge(ocStatus)}`}>{sh.levels[ocStatus]}</span>
          </div>
          <div className="metric-pair">
            <span>{sh.soilPh} ({phVal})</span>
            <span className={`badge ${statusBadge(phStatus)}`}>{sh.levels[phStatus]}</span>
          </div>

          <div className="action-box">
            <small>{sh.advisoryTitle}</small>
            <strong>
              {phStatus === "acidic"
                ? sh.acidicAdvice
                : phStatus === "alkaline"
                  ? sh.alkalineAdvice
                  : sh.neutralAdvice}
            </strong>
            {ocStatus === "low" && (
              <small style={{ marginTop: "0.35rem" }}>🌿 {sh.lowOcTip}</small>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
