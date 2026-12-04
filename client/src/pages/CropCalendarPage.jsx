import { useState } from "react";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

const CROP_TIMELINES = {
  Wheat: [
    { day: 0, en: "Sowing & Basal DAP/Potash", hi: "बुवाई और आधारभूत DAP/पोटाश" },
    { day: 21, en: "CRI Stage — Critical 1st Irrigation + 1st Urea Top-Dressing", hi: "CRI चरण — पहली आवश्यक सिंचाई + पहली यूरिया खुराक" },
    { day: 42, en: "Tillering & Weed Control + 2nd Irrigation", hi: "कल्ले फूटने व खरपतवार नियंत्रण + दूसरी सिंचाई" },
    { day: 68, en: "Flowering / Booting — Check Rust & Aphids", hi: "फूल/बाली निकलना — रतुआ व माहू की जांच" },
    { day: 95, en: "Milk & Dough Stage — Final Light Irrigation", hi: "दूधिया व दाना भराव अवस्था — अंतिम हल्की सिंचाई" },
    { day: 125, en: "Physiological Maturity & Harvest Window", hi: "फसल पकना और कटाई का समय" },
  ],
  Rice: [
    { day: 0, en: "Transplanting & Basal Fertilizer", hi: "रोपाई और आधारभूत उर्वरक" },
    { day: 20, en: "Active Tillering — Weed Check & 1st Urea Split", hi: "कल्ले निकलना — खरपतवार जांच व यूरिया" },
    { day: 45, en: "Panicle Initiation — Maintain 3–5 cm Water", hi: "बाली बनना — खेत में 3–5 सेमी पानी बनाए रखें" },
    { day: 70, en: "Flowering Stage — Monitor BPH / Blast", hi: "फूल अवस्था — भूरा फुदका व ब्लास्ट निगरानी" },
    { day: 105, en: "Drain Water 10 Days Before Harvest", hi: "कटाई से 10 दिन पहले खेत से पानी निकालें" },
    { day: 120, en: "Harvest at 20% Grain Moisture", hi: "20% दाना नमी पर कटाई" },
  ],
  Cotton: [
    { day: 0, en: "Sowing & Pre-emergence Weed Control", hi: "बुवाई व प्रारंभिक खरपतवार नियंत्रण" },
    { day: 30, en: "Vegetative Growth — Gap Filling & 1st Top-Dressing", hi: "वानस्पतिक वृद्धि — सिंचाई व पहली खाद" },
    { day: 55, en: "Square Formation — Pheromone Trap for Bollworm", hi: "कलियां बनना — गुलाबी सुंडी हेतु फेरोमोन ट्रैप" },
    { day: 85, en: "Flowering & Boll Development", hi: "फूल व टिंडे बनने की अवस्था" },
    { day: 140, en: "First Picking Window (Dry Bolls)", hi: "पहली चुगाई का समय" },
  ],
  Mustard: [
    { day: 0, en: "Sowing with Basal Sulphur & DAP", hi: "सल्फर व DAP के साथ बुवाई" },
    { day: 25, en: "Thinning & 1st Irrigation + Urea Split", hi: "विरलन, पहली सिंचाई और यूरिया" },
    { day: 50, en: "Flowering — Monitor Painted Bug & Aphids", hi: "फूल आना — माहू कीट की निगरानी" },
    { day: 80, en: "Pod Filling — 2nd Irrigation", hi: "फली भराव — दूसरी सिंचाई" },
    { day: 115, en: "Harvest when 75% Pods Turn Yellow", hi: "75% फलियां पीली होने पर कटाई" },
  ],
  Potato: [
    { day: 0, en: "Tuber Planting & Basal NPK", hi: "आलू बुवाई व आधारभूत NPK" },
    { day: 25, en: "Earthing Up & Urea Top-Dressing", hi: "मिट्टी चढ़ाना और यूरिया खुराक" },
    { day: 45, en: "Tuber Bulking — Late Blight Preventive Spray", hi: "कंद विकास — पछेती झुलसा बचाव छिड़काव" },
    { day: 75, en: "Dehaulming (Cut Tops) Before Digging", hi: "खुदाई से पहले पौधे काटना" },
    { day: 90, en: "Harvest & Shade Curing", hi: "खुदाई व छाया में सुखाना" },
  ],
  Maize: [
    { day: 0, en: "Sowing & Basal NPK", hi: "बुवाई व आधारभूत NPK" },
    { day: 22, en: "Knee-High Stage — Monitor Fall Armyworm", hi: "घुटने तक ऊंचाई — फॉल आर्मीवर्म निगरानी" },
    { day: 48, en: "Tasseling & Silking — Critical Irrigation", hi: "नर व मादा मंजरी — आवश्यक सिंचाई" },
    { day: 75, en: "Grain Filling Stage", hi: "दाना भराव अवस्था" },
    { day: 100, en: "Harvest at Dry Husk Stage", hi: "भुट्टा सूखने पर कटाई" },
  ],
};

const PMFBY_SEASON_RATES = {
  rabi: { pct: 1.5, en: "Rabi (1.5% Farmer Share)", hi: "रबी (1.5% किसान अंश)" },
  kharif: { pct: 2.0, en: "Kharif (2.0% Farmer Share)", hi: "खरीफ (2.0% किसान अंश)" },
  commercial: { pct: 5.0, en: "Commercial / Horticulture (5.0%)", hi: "वाणिज्यिक / बागवानी (5.0%)" },
};

function readSowingMap() {
  try {
    const raw = localStorage.getItem("agri-sowing-dates");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function addDaysIso(isoDate, days) {
  const dt = new Date(`${isoDate}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  return dt;
}

export default function CropCalendarPage() {
  const { plots } = useFarmData();
  const { lang, t } = useLanguage();
  const cc = t.cropCalendar;
  const isHi = lang === "hi";

  const [selectedPlotId, setSelectedPlotId] = useState(plots[0]?.id || "");
  const selectedPlot = plots.find((p) => p.id === selectedPlotId) || plots[0];
  const [sowingMap, setSowingMap] = useState(readSowingMap);

  const [todayMs] = useState(() => {
    const dt = new Date();
    dt.setHours(0, 0, 0, 0);
    return dt.getTime();
  });

  // Default sowing date ~25 days ago so users immediately see past, active, and upcoming milestones
  const defaultSowingIso = new Date(todayMs - 25 * 86400000).toISOString().slice(0, 10);

  const sowingIso = sowingMap[selectedPlot?.id] || defaultSowingIso;
  const cropKey = CROP_TIMELINES[selectedPlot?.crop] ? selectedPlot.crop : "Wheat";
  const stages = CROP_TIMELINES[cropKey];

  const startMs = new Date(`${sowingIso}T00:00:00`).getTime();
  const daysAfterSowing = Number.isFinite(startMs) ? Math.round((todayMs - startMs) / 86400000) : 0;

  const handleSowingChange = (newDate) => {
    if (!selectedPlot) return;
    const next = { ...sowingMap, [selectedPlot.id]: newDate };
    setSowingMap(next);
    localStorage.setItem("agri-sowing-dates", JSON.stringify(next));
  };

  // PMFBY & Scheme Eligibility State
  const [season, setSeason] = useState("rabi");
  const [insuredAcresInput, setInsuredAcresInput] = useState(String(selectedPlot?.areaAcres ?? 5.5));
  const [sumPerHaInput, setSumPerHaInput] = useState("65000");
  const [hasAadhaarBank, setHasAadhaarBank] = useState(true);
  const [hasLandRecord, setHasLandRecord] = useState(true);
  const [needsPump, setNeedsPump] = useState(true);

  const safeAcres = Math.max(0.1, Number(insuredAcresInput) || 0.1);
  const insuredHa = safeAcres * 0.404686;
  const sumPerHa = Math.max(0, Number(sumPerHaInput) || 0);
  const totalSumInsured = insuredHa * sumPerHa;
  const farmerRatePct = PMFBY_SEASON_RATES[season].pct;
  const farmerPremium = (totalSumInsured * farmerRatePct) / 100;
  // Illustrative actuarial rate ~10% — remaining subsidy shared 50:50 by Centre & State
  const govtSubsidyEst = Math.max(0, (totalSumInsured * 10) / 100 - farmerPremium);

  const schemes = [
    {
      name: "PMFBY (Fasal Bima Yojana)",
      eligible: hasLandRecord && hasAadhaarBank,
      benefitEn: `Cover ₹${Math.round(totalSumInsured).toLocaleString("en-IN")} for ₹${Math.round(farmerPremium).toLocaleString("en-IN")} farmer premium (${farmerRatePct}%)`,
      benefitHi: `₹${Math.round(farmerPremium).toLocaleString("en-IN")} प्रीमियम (${farmerRatePct}%) में ₹${Math.round(totalSumInsured).toLocaleString("en-IN")} फसल बीमा कवर`,
      docsEn: "Aadhaar, Land Khata/Khatauni or Tenant Agreement, Sowing Certificate",
      docsHi: "आधार, खतौनी/भूमि दस्तावेज या बंटाईदार प्रमाण, बुवाई प्रमाणपत्र",
    },
    {
      name: "PM-KISAN Samman Nidhi",
      eligible: hasLandRecord && hasAadhaarBank,
      benefitEn: "₹6,000 / year direct benefit transfer in 3 installments",
      benefitHi: "₹6,000 / वर्ष (3 किश्तों में सीधे बैंक खाते में)",
      docsEn: "Landholding Record, e-KYC via Aadhaar, NPCI-linked Bank Account",
      docsHi: "भूमि अभिलेख, आधार e-KYC, NPCI लिंक बैंक खाता",
    },
    {
      name: "Kisan Credit Card (KCC)",
      eligible: hasLandRecord && hasAadhaarBank,
      benefitEn: "Short-term crop loan up to ₹3 lakh at effective 4% interest (on timely repayment)",
      benefitHi: "समय पर भुगतान पर 4% प्रभावी ब्याज दर पर ₹3 लाख तक फसल ऋण",
      docsEn: "Land Record, Aadhaar, PAN/Photo, Bank Passbook",
      docsHi: "खतौनी, आधार, फोटो व बैंक पासबुक",
    },
    {
      name: "PM-KUSUM Solar Pump",
      eligible: hasLandRecord && needsPump,
      benefitEn: "Up to 60% subsidy (30% Central + 30% State) on standalone solar water pumps",
      benefitHi: "सोलर पंप पर 60% तक सरकारी अनुदान (30% केंद्र + 30% राज्य)",
      docsEn: "Land Record, Aadhaar, Bank Details, Electricity/Pump Declaration",
      docsHi: "भूमि अभिलेख, आधार, बैंक विवरण, सिंचाई घोषणा",
    },
  ];

  const dateFmt = new Intl.DateTimeFormat(isHi ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{cc.title}</h1>
          <p className="page-subtitle">{cc.subtitle}</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack-list">
          <div className="crop-row-head">
            <h2 className="card-title" style={{ marginBottom: 0 }}>📅 {cc.calendarTitle}</h2>
            <span className="badge badge-green">
              {daysAfterSowing >= 0 ? `DAS: ${daysAfterSowing}` : cc.upcoming}
            </span>
          </div>

          <div className="grid-2">
            <label className="form-field">
              <span>{cc.selectPlot}</span>
              <select
                className="select-input"
                value={selectedPlot?.id || ""}
                onChange={(e) => setSelectedPlotId(e.target.value)}
              >
                {plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.crop}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>{cc.sowingDate}</span>
              <input
                type="date"
                value={sowingIso}
                onChange={(e) => handleSowingChange(e.target.value)}
              />
            </label>
          </div>

          <div className="timeline-list">
            {stages.map((st, idx) => {
              const targetDate = addDaysIso(sowingIso, st.day);
              const nextDay = stages[idx + 1]?.day ?? 999;
              const isDone = daysAfterSowing >= nextDay;
              const isCurrent = daysAfterSowing >= st.day && daysAfterSowing < nextDay;
              const stateCls = isDone ? "done" : isCurrent ? "current" : "upcoming";

              return (
                <div key={st.day} className={`timeline-item ${stateCls}`}>
                  <div className="timeline-dot">
                    {isDone ? "✓" : isCurrent ? "●" : "○"}
                  </div>
                  <div className="timeline-content">
                    <div className="crop-row-head">
                      <strong>Day {st.day} · {dateFmt.format(targetDate)}</strong>
                      <span className={`badge ${isDone ? "badge-green" : isCurrent ? "badge-amber" : "badge-blue"}`}>
                        {isDone ? cc.stageDone : isCurrent ? cc.stageCurrent : cc.stageUpcoming}
                      </span>
                    </div>
                    <p>{isHi ? st.hi : st.en}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card stack-list">
          <h2 className="card-title">🛡️ {cc.pmfbyTitle}</h2>

          <div className="grid-3">
            <label className="form-field">
              <span>{cc.seasonLabel}</span>
              <select className="select-input" value={season} onChange={(e) => setSeason(e.target.value)}>
                {Object.entries(PMFBY_SEASON_RATES).map(([key, val]) => (
                  <option key={key} value={key}>
                    {isHi ? val.hi : val.en}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>{cc.insuredArea}</span>
              <input
                type="number"
                step="0.5"
                min="0.1"
                value={insuredAcresInput}
                onChange={(e) => setInsuredAcresInput(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>{cc.sumPerHa}</span>
              <input
                type="number"
                step="1000"
                min="0"
                value={sumPerHaInput}
                onChange={(e) => setSumPerHaInput(e.target.value)}
              />
            </label>
          </div>

          <div className="grid-3">
            <div className="metric-pair">
              <span>{cc.sumInsured}</span>
              <strong>₹{Math.round(totalSumInsured).toLocaleString("en-IN")}</strong>
            </div>
            <div className="metric-pair">
              <span>{cc.farmerPremium}</span>
              <strong>₹{Math.round(farmerPremium).toLocaleString("en-IN")}</strong>
            </div>
            <div className="metric-pair">
              <span>{cc.govtSubsidy}</span>
              <strong>₹{Math.round(govtSubsidyEst).toLocaleString("en-IN")}</strong>
            </div>
          </div>

          <div className="stack-list">
            <label className="toggle-row">
              <span>{cc.checkLand}</span>
              <input type="checkbox" checked={hasLandRecord} onChange={() => setHasLandRecord((v) => !v)} />
            </label>
            <label className="toggle-row">
              <span>{cc.checkBank}</span>
              <input type="checkbox" checked={hasAadhaarBank} onChange={() => setHasAadhaarBank((v) => !v)} />
            </label>
            <label className="toggle-row">
              <span>{cc.checkPump}</span>
              <input type="checkbox" checked={needsPump} onChange={() => setNeedsPump((v) => !v)} />
            </label>
          </div>

          <h3 className="card-title" style={{ marginTop: "0.5rem", marginBottom: "0.25rem" }}>
            {cc.schemesTitle}
          </h3>
          <div className="stack-list">
            {schemes.map((sc) => (
              <div key={sc.name} className="scheme-card">
                <div className="crop-row-head">
                  <strong>{sc.name}</strong>
                  <span className={`badge ${sc.eligible ? "badge-green" : "badge-red"}`}>
                    {sc.eligible ? cc.eligible : cc.notEligible}
                  </span>
                </div>
                <p style={{ fontSize: "0.88rem", marginTop: "0.3rem" }}>
                  {isHi ? sc.benefitHi : sc.benefitEn}
                </p>
                <small className="muted-inline">
                  {cc.docsLabel}: {isHi ? sc.docsHi : sc.docsEn}
                </small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
