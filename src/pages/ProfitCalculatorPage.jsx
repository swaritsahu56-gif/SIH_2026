import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

const CROP_PRESETS = {
  Wheat: { yieldPerAcre: 20, pricePerQtl: 2425, seed: 1800, fertilizer: 3200, irrigation: 2200, pesticide: 1200, labor: 4500, transport: 1000 },
  Rice: { yieldPerAcre: 24, pricePerQtl: 2310, seed: 1600, fertilizer: 3800, irrigation: 4200, pesticide: 1800, labor: 6000, transport: 1200 },
  Cotton: { yieldPerAcre: 10, pricePerQtl: 7150, seed: 2400, fertilizer: 4000, irrigation: 2800, pesticide: 3500, labor: 7000, transport: 1400 },
  Mustard: { yieldPerAcre: 9, pricePerQtl: 5820, seed: 900, fertilizer: 2400, irrigation: 1600, pesticide: 1100, labor: 3500, transport: 900 },
  Potato: { yieldPerAcre: 95, pricePerQtl: 1250, seed: 14000, fertilizer: 6500, irrigation: 3500, pesticide: 3200, labor: 9000, transport: 3500 },
  Maize: { yieldPerAcre: 22, pricePerQtl: 2150, seed: 2200, fertilizer: 3400, irrigation: 2400, pesticide: 1500, labor: 4800, transport: 1100 },
};

const COST_FIELDS = [
  { key: "seed", labelKey: "seedCost" },
  { key: "fertilizer", labelKey: "fertilizerCost" },
  { key: "irrigation", labelKey: "irrigationCost" },
  { key: "pesticide", labelKey: "pesticideCost" },
  { key: "labor", labelKey: "laborCost" },
  { key: "transport", labelKey: "transportCost" },
];

function readScenarios() {
  try {
    const raw = localStorage.getItem("agri-profit-scenarios");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function formatInr(amount) {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function toNonNegNum(strVal) {
  const n = Number(strVal);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function presetToCostStrings(preset, multiplier = 1) {
  return {
    seed: String(Math.round(preset.seed * multiplier)),
    fertilizer: String(Math.round(preset.fertilizer * multiplier)),
    irrigation: String(Math.round(preset.irrigation * multiplier)),
    pesticide: String(Math.round(preset.pesticide * multiplier)),
    labor: String(Math.round(preset.labor * multiplier)),
    transport: String(Math.round(preset.transport * multiplier)),
  };
}

export default function ProfitCalculatorPage() {
  const { plots } = useFarmData();
  const { t } = useLanguage();
  const routeLocation = useLocation();
  const pr = t.profit;

  const shcState = routeLocation.state;
  const firstPlot = plots[0];
  const initialCrop = shcState?.shcCrop || firstPlot?.crop || "Wheat";
  const initialPreset = CROP_PRESETS[initialCrop] || CROP_PRESETS.Wheat;
  const initialAcres = shcState?.shcAcres ?? firstPlot?.areaAcres ?? 5.5;

  const [selectedPlotId, setSelectedPlotId] = useState(firstPlot?.id || "custom");
  const [cropName, setCropName] = useState(initialCrop);
  const [acresInput, setAcresInput] = useState(String(initialAcres));
  const [yieldInput, setYieldInput] = useState(String(initialPreset.yieldPerAcre));
  const [priceInput, setPriceInput] = useState(String(initialPreset.pricePerQtl));
  const [costBasis, setCostBasis] = useState(shcState?.shcFertilizerCost ? "total" : "perAcre");
  const [costsInput, setCostsInput] = useState(() => {
    const base = presetToCostStrings(
      initialPreset,
      shcState?.shcFertilizerCost ? initialAcres : 1
    );
    if (shcState?.shcFertilizerCost) {
      base.fertilizer = String(shcState.shcFertilizerCost);
    }
    return base;
  });

  const [mandiRates, setMandiRates] = useState([]);
  const [mandiNotice, setMandiNotice] = useState("");
  const [scenarios, setScenarios] = useState(readScenarios);

  useEffect(() => {
    let active = true;
    fetch("/api/market")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.records) setMandiRates(data.records);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const numericAcres = toNonNegNum(acresInput);
  const numericYield = toNonNegNum(yieldInput);
  const numericPrice = toNonNegNum(priceInput);

  const applyPreset = (cropKey, basis = costBasis, areaForTotal = numericAcres) => {
    const preset = CROP_PRESETS[cropKey] || CROP_PRESETS.Wheat;
    setCropName(cropKey);
    setYieldInput(String(preset.yieldPerAcre));
    setPriceInput(String(preset.pricePerQtl));
    setMandiNotice("");
    const mult = basis === "total" ? Math.max(0.1, areaForTotal) : 1;
    setCostsInput(presetToCostStrings(preset, mult));
  };

  const handleSelectPlot = (id) => {
    setSelectedPlotId(id);
    if (id === "custom") return;
    const plot = plots.find((p) => p.id === id);
    if (!plot) return;
    const plotAcres = Number(plot.areaAcres) || 1;
    setAcresInput(String(plotAcres));
    const matchedPreset = CROP_PRESETS[plot.crop] ? plot.crop : "Wheat";
    applyPreset(matchedPreset, costBasis, plotAcres);
    if (!CROP_PRESETS[plot.crop]) setCropName(plot.crop);
  };

  const handleSwitchCostBasis = (nextBasis) => {
    if (nextBasis === costBasis) return;
    const factor = numericAcres > 0 ? numericAcres : 1;
    const converted = {};
    for (const { key } of COST_FIELDS) {
      const cur = toNonNegNum(costsInput[key]);
      const nextVal = nextBasis === "total" ? Math.round(cur * factor) : Math.round(cur / factor);
      converted[key] = String(nextVal);
    }
    setCostsInput(converted);
    setCostBasis(nextBasis);
  };

  const handleSyncMandi = () => {
    const q = cropName.trim().toLowerCase();
    if (!q) {
      setMandiNotice(pr.mandiNotFound);
      return;
    }
    const match = mandiRates.find((r) => r.crop.toLowerCase().includes(q));
    if (match?.modalPrice) {
      setPriceInput(String(match.modalPrice));
      setMandiNotice(`${pr.mandiSynced}: ₹${match.modalPrice}/qtl (${match.mandi})`);
      return;
    }
    if (CROP_PRESETS[cropName]) {
      setPriceInput(String(CROP_PRESETS[cropName].pricePerQtl));
      setMandiNotice(`${pr.mandiSynced}: ₹${CROP_PRESETS[cropName].pricePerQtl}/qtl`);
      return;
    }
    setMandiNotice(pr.mandiNotFound);
  };

  const updateCostField = (key, rawValue) => {
    if (rawValue === "" || /^\d*\.?\d*$/.test(rawValue)) {
      setCostsInput((prev) => ({ ...prev, [key]: rawValue }));
    }
  };

  const rawCostSum = COST_FIELDS.reduce((sum, f) => sum + toNonNegNum(costsInput[f.key]), 0);
  const totalCost = costBasis === "perAcre" ? rawCostSum * numericAcres : rawCostSum;
  const costPerAcre = numericAcres > 0 ? totalCost / numericAcres : 0;

  const totalYield = numericAcres * numericYield;
  const grossRevenue = totalYield * numericPrice;
  const netProfit = grossRevenue - totalCost;
  const profitPerAcre = numericAcres > 0 ? netProfit / numericAcres : 0;
  const roi = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;
  const breakEvenPrice = totalYield > 0 ? totalCost / totalYield : 0;
  const costSharePct =
    grossRevenue > 0 ? Math.min(100, Math.round((totalCost / grossRevenue) * 100)) : totalCost > 0 ? 100 : 0;

  const handleSaveScenario = () => {
    if (numericAcres <= 0) return;
    const entry = {
      id: `sc-${Date.now()}`,
      crop: cropName.trim() || "Crop",
      acres: numericAcres,
      totalYield: Number(totalYield.toFixed(1)),
      grossRevenue: Math.round(grossRevenue),
      totalCost: Math.round(totalCost),
      netProfit: Math.round(netProfit),
      roi: Number(roi.toFixed(1)),
    };
    const next = [entry, ...scenarios].slice(0, 8);
    setScenarios(next);
    localStorage.setItem("agri-profit-scenarios", JSON.stringify(next));
  };

  const handleDeleteScenario = (id) => {
    const next = scenarios.filter((s) => s.id !== id);
    setScenarios(next);
    localStorage.setItem("agri-profit-scenarios", JSON.stringify(next));
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{pr.title}</h1>
          <p className="page-subtitle">{pr.subtitle}</p>
        </div>
        <div className="header-badges">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => applyPreset(CROP_PRESETS[cropName] ? cropName : "Wheat", costBasis, numericAcres)}
          >
            🔄 {pr.resetBtn}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSaveScenario}>
            + {pr.saveScenario}
          </button>
        </div>
      </div>

      <div className="grid-4">
        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{pr.grossRevenue}</span>
            <span className="kpi-icon">💰</span>
          </div>
          <strong className="kpi-value">{formatInr(grossRevenue)}</strong>
          <small className="muted-inline">{totalYield.toFixed(1)} qtl</small>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{pr.totalCost}</span>
            <span className="kpi-icon">🧾</span>
          </div>
          <strong className="kpi-value">{formatInr(totalCost)}</strong>
          <small className="muted-inline">{formatInr(costPerAcre)} / acre</small>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{netProfit >= 0 ? pr.netProfit : pr.netLoss}</span>
            <span className="kpi-icon">{netProfit >= 0 ? "📈" : "📉"}</span>
          </div>
          <strong className={`kpi-value ${netProfit < 0 ? "text-danger" : ""}`}>
            {formatInr(netProfit)}
          </strong>
          <small className="muted-inline">{formatInr(profitPerAcre)} / acre</small>
        </div>

        <div className="card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{pr.roi}</span>
            <span className="kpi-icon">🎯</span>
          </div>
          <strong className={`kpi-value ${roi < 0 ? "text-danger" : ""}`}>{roi.toFixed(1)}%</strong>
          <small className="muted-inline">{pr.breakEven}: {formatInr(breakEvenPrice)}/qtl</small>
        </div>
      </div>

      <div className="card">
        <div className="crop-row-head" style={{ marginBottom: "0.5rem" }}>
          <strong>{pr.summaryTitle}</strong>
          <span className={`badge ${netProfit >= 0 ? "badge-green" : "badge-red"}`}>
            {pr.totalCost}: {costSharePct}% of {pr.grossRevenue}
          </span>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{
              width: `${costSharePct}%`,
              background: netProfit >= 0 ? "var(--amber)" : "var(--red)",
            }}
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-list">
          <h2 className="card-title">{pr.inputsTitle}</h2>

          <label className="form-field">
            <span>{pr.loadPlot}</span>
            <select
              className="select-input"
              value={selectedPlotId}
              onChange={(e) => handleSelectPlot(e.target.value)}
            >
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.crop} ({p.areaAcres} {t.dashboard.acresUnit})
                </option>
              ))}
              <option value="custom">{pr.customPlot}</option>
            </select>
          </label>

          <div>
            <span className="kpi-label" style={{ display: "block", marginBottom: "0.4rem" }}>
              {pr.cropPreset}
            </span>
            <div className="sample-chips">
              {Object.keys(CROP_PRESETS).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`btn ${cropName === key ? "btn-primary" : "btn-outline"}`}
                  onClick={() => applyPreset(key, costBasis, numericAcres)}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <label className="form-field">
            <span>{pr.cropNameLabel}</span>
            <input
              type="text"
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
            />
          </label>

          <div className="grid-2">
            <label className="form-field">
              <span>{pr.areaAcres}</span>
              <input
                type="number"
                step="0.5"
                min="0"
                value={acresInput}
                onChange={(e) => setAcresInput(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>{pr.yieldPerAcre}</span>
              <input
                type="number"
                step="0.5"
                min="0"
                value={yieldInput}
                onChange={(e) => setYieldInput(e.target.value)}
              />
            </label>
          </div>

          <label className="form-field">
            <span>{pr.pricePerQtl}</span>
            <div className="chat-input-row">
              <input
                type="number"
                min="0"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
              />
              <button type="button" className="btn btn-outline" onClick={handleSyncMandi}>
                📈 {pr.syncMandi}
              </button>
            </div>
            {mandiNotice && <small className="muted-inline">{mandiNotice}</small>}
          </label>
        </div>

        <div className="card stack-list">
          <div className="crop-row-head">
            <h2 className="card-title" style={{ marginBottom: 0 }}>{pr.costsTitle}</h2>
            <div className="filter-tabs">
              <button
                type="button"
                className={`btn btn-compact ${costBasis === "perAcre" ? "btn-primary" : "btn-outline"}`}
                onClick={() => handleSwitchCostBasis("perAcre")}
              >
                {pr.costModePerAcre}
              </button>
              <button
                type="button"
                className={`btn btn-compact ${costBasis === "total" ? "btn-primary" : "btn-outline"}`}
                onClick={() => handleSwitchCostBasis("total")}
              >
                {pr.costModeTotal}
              </button>
            </div>
          </div>

          <div className="grid-2">
            {COST_FIELDS.map((field) => {
              const val = toNonNegNum(costsInput[field.key]);
              const altDisplay =
                costBasis === "perAcre"
                  ? `${formatInr(val * numericAcres)} total`
                  : `${formatInr(numericAcres > 0 ? val / numericAcres : 0)} / acre`;

              return (
                <label key={field.key} className="form-field">
                  <span>
                    {pr[field.labelKey]} ({costBasis === "perAcre" ? "₹/acre" : "₹"})
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={costsInput[field.key]}
                    onChange={(e) => updateCostField(field.key, e.target.value)}
                  />
                  <small className="muted-inline">{altDisplay}</small>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card table-wrap">
        <h2 className="card-title">{pr.savedTitle}</h2>
        {scenarios.length === 0 ? (
          <p className="muted-block">{pr.noScenarios}</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.market.cropCol}</th>
                <th>{pr.areaAcres}</th>
                <th>{pr.totalYield}</th>
                <th>{pr.grossRevenue}</th>
                <th>{pr.totalCost}</th>
                <th>{pr.netProfit}</th>
                <th>{pr.roi}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {scenarios.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.crop}</strong></td>
                  <td>{row.acres}</td>
                  <td>{row.totalYield} qtl</td>
                  <td>{formatInr(row.grossRevenue)}</td>
                  <td>{formatInr(row.totalCost)}</td>
                  <td>
                    <span className={`badge ${row.netProfit >= 0 ? "badge-green" : "badge-red"}`}>
                      {formatInr(row.netProfit)}
                    </span>
                  </td>
                  <td>{row.roi}%</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline btn-compact"
                      onClick={() => handleDeleteScenario(row.id)}
                    >
                      {pr.deleteBtn}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
