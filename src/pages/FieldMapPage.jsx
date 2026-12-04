import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import "./AppPages.css";

function getPlotColor(moisture) {
  if (moisture < 40) return "#dc2626";
  if (moisture < 55) return "#d97706";
  return "#16a34a";
}

export default function FieldMapPage() {
  const { user } = useAuth();
  const {
    plots,
    addPlot,
    deletePlot,
    updatePlotMoisture,
    detectCurrentLocation,
    setFarmLocation,
    locationLoading,
    locationError,
  } = useFarmData();
  const { t } = useLanguage();
  const fm = t.fieldMap;

  const mapElRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [selectedId, setSelectedId] = useState(plots[0]?.id || "");
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState([]);
  const [newPlotName, setNewPlotName] = useState("");
  const [newCrop, setNewCrop] = useState("Wheat");
  const [newArea, setNewArea] = useState("2.5");
  const [newMoisture, setNewMoisture] = useState("55");
  const [clickedCoords, setClickedCoords] = useState(null);

  const selected = plots.find((p) => p.id === selectedId) || plots[0];
  const newLat = clickedCoords?.lat ?? String(user?.lat ?? 26.8467);
  const newLon = clickedCoords?.lon ?? String(user?.lon ?? 80.9462);

  const initialCenterRef = useRef([
    selected?.lat ?? user?.lat ?? 26.8467,
    selected?.lon ?? user?.lon ?? 80.9462,
  ]);

  useEffect(() => {
    if (!mapElRef.current || mapInstanceRef.current) return;

    const map = L.map(mapElRef.current).setView(initialCenterRef.current, 15);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    map.on("click", (evt) => {
      setClickedCoords({
        lat: evt.latlng.lat.toFixed(4),
        lon: evt.latlng.lng.toFixed(4),
      });
    });

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    for (const plot of plots) {
      const color = getPlotColor(plot.moisture);
      const isSelected = plot.id === selected?.id;
      const circle = L.circleMarker([plot.lat, plot.lon], {
        radius: isSelected ? 14 : 10,
        color,
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.4,
      });
      circle.bindPopup(`<strong>${plot.name}</strong><br/>${plot.crop} · ${plot.moisture}%`);
      circle.on("click", () => setSelectedId(plot.id));
      circle.addTo(group);
    }

    if (selected) {
      map.panTo([selected.lat, selected.lon], { animate: true });
    }
  }, [plots, selected]);

  const handleAddPlot = (e) => {
    e.preventDefault();
    if (!newPlotName.trim() || !newCrop.trim()) return;
    addPlot({
      name: newPlotName.trim(),
      crop: newCrop.trim(),
      areaAcres: Number(newArea) || 2,
      moisture: Math.min(100, Math.max(0, Number(newMoisture) || 50)),
      lat: Number(newLat) || user?.lat || 26.8467,
      lon: Number(newLon) || user?.lon || 80.9462,
    });
    setNewPlotName("");
  };

  const handleDetectGps = async () => {
    const loc = await detectCurrentLocation();
    if (loc) {
      setClickedCoords({ lat: String(loc.lat), lon: String(loc.lon) });
      mapInstanceRef.current?.setView([loc.lat, loc.lon], 15);
    }
  };

  const handleSearchCity = async (e) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(cityQuery.trim())}`);
    if (res.ok) {
      const data = await res.json();
      setCityResults(data.results || []);
    }
  };

  const applyCity = (item) => {
    setFarmLocation({ name: item.name, lat: item.lat, lon: item.lon });
    setClickedCoords({ lat: item.lat.toFixed(4), lon: item.lon.toFixed(4) });
    mapInstanceRef.current?.setView([item.lat, item.lon], 15);
    setCityResults([]);
    setCityQuery("");
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{fm.title}</h1>
          <p className="page-subtitle">{fm.subtitle}</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={handleDetectGps} disabled={locationLoading}>
          📍 {locationLoading ? "..." : fm.detectGps}
        </button>
      </div>

      {locationError && <div className="form-error">{locationError}</div>}

      <div className="card stack-list">
        <form className="chat-input-row" onSubmit={handleSearchCity}>
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder={t.settings.searchCityPlaceholder}
          />
          <button type="submit" className="btn btn-outline">
            🔍 {t.settings.searchBtn}
          </button>
        </form>

        {cityResults.length > 0 && (
          <div className="sample-chips">
            {cityResults.map((item) => (
              <button
                key={`${item.lat}-${item.lon}`}
                type="button"
                className="btn btn-outline"
                onClick={() => applyCity(item)}
              >
                📍 {item.name}
              </button>
            ))}
          </div>
        )}

        <div ref={mapElRef} className="leaflet-map-box" />
        <p className="muted-inline">{fm.clickMapHint}</p>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title">{fm.selectField}</h2>
          <div className="field-map-grid">
            {plots.map((plot) => (
              <button
                key={plot.id}
                type="button"
                className={`field-plot ${selected?.id === plot.id ? "active" : ""} ${
                  plot.moisture < 40 ? "plot-alert" : plot.moisture < 55 ? "plot-moderate" : ""
                }`}
                onClick={() => setSelectedId(plot.id)}
              >
                <strong>{plot.name}</strong>
                <span>{plot.crop}</span>
                <small>{plot.moisture}% · NDVI {plot.ndvi}</small>
              </button>
            ))}
          </div>

          {selected && (
            <div className="stack-list" style={{ marginTop: "1rem" }}>
              <div className="metric-pair">
                <span>{fm.cropLabel}</span>
                <strong>{selected.crop}</strong>
              </div>
              <div className="metric-pair">
                <span>{fm.areaLabel}</span>
                <strong>{selected.areaAcres} {t.dashboard.acresUnit}</strong>
              </div>
              <div className="metric-pair">
                <span>{fm.coordsLabel}</span>
                <strong>{selected.lat}, {selected.lon}</strong>
              </div>
              <label className="form-field">
                <span>{fm.moistureLabel}: {selected.moisture}%</span>
                <input
                  type="range"
                  min="10"
                  max="95"
                  value={selected.moisture}
                  onChange={(e) => updatePlotMoisture(selected.id, Number(e.target.value))}
                />
              </label>
              {plots.length > 1 && (
                <button type="button" className="btn btn-outline" onClick={() => deletePlot(selected.id)}>
                  🗑️ {fm.deleteBtn}
                </button>
              )}
            </div>
          )}
        </div>

        <form className="card stack-list" onSubmit={handleAddPlot}>
          <h2 className="card-title">{fm.addPlotTitle}</h2>
          <label className="form-field">
            <span>{fm.plotName}</span>
            <input
              type="text"
              value={newPlotName}
              onChange={(e) => setNewPlotName(e.target.value)}
              placeholder="Field D"
              required
            />
          </label>
          <label className="form-field">
            <span>{fm.cropName}</span>
            <input
              type="text"
              value={newCrop}
              onChange={(e) => setNewCrop(e.target.value)}
              required
            />
          </label>
          <div className="grid-2">
            <label className="form-field">
              <span>{fm.areaAcres}</span>
              <input type="number" step="0.5" value={newArea} onChange={(e) => setNewArea(e.target.value)} />
            </label>
            <label className="form-field">
              <span>{fm.moistureLabel} (%)</span>
              <input type="number" min="0" max="100" value={newMoisture} onChange={(e) => setNewMoisture(e.target.value)} />
            </label>
          </div>
          <div className="grid-2">
            <label className="form-field">
              <span>Latitude</span>
              <input
                type="text"
                value={newLat}
                onChange={(e) => setClickedCoords({ lat: e.target.value, lon: newLon })}
              />
            </label>
            <label className="form-field">
              <span>Longitude</span>
              <input
                type="text"
                value={newLon}
                onChange={(e) => setClickedCoords({ lat: newLat, lon: e.target.value })}
              />
            </label>
          </div>
          <button type="submit" className="btn btn-primary">+ {fm.addBtn}</button>
        </form>
      </div>
    </div>
  );
}
