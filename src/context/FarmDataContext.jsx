import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { FarmDataContext } from "./farmContextObj";

const INITIAL_PLOTS = [
  { id: "plot-a", name: "Field A", crop: "Wheat", areaAcres: 5.5, moisture: 36, ndvi: 0.78, latOffset: 0.002, lonOffset: -0.002 },
  { id: "plot-b", name: "Field B", crop: "Rice", areaAcres: 4.0, moisture: 68, ndvi: 0.71, latOffset: -0.0015, lonOffset: 0.0025 },
  { id: "plot-c", name: "Field C", crop: "Cotton", areaAcres: 3.0, moisture: 58, ndvi: 0.84, latOffset: -0.0025, lonOffset: -0.0015 },
];

function buildDefaultPlots(lat, lon) {
  return INITIAL_PLOTS.map((p) => ({
    id: p.id,
    name: p.name,
    crop: p.crop,
    areaAcres: p.areaAcres,
    moisture: p.moisture,
    ndvi: p.ndvi,
    lat: Number((lat + p.latOffset).toFixed(4)),
    lon: Number((lon + p.lonOffset).toFixed(4)),
  }));
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function FarmDataProvider({ children }) {
  const { user, updateProfile } = useAuth();
  const baseLat = user?.lat ?? 26.8467;
  const baseLon = user?.lon ?? 80.9462;

  const [apiHealth, setApiHealth] = useState({
    aiConfigured: false,
    aiProvider: null,
    weatherProvider: "open-meteo",
    mandiConfigured: false,
  });

  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");

  const [plots, setPlots] = useState(() => {
    const saved = readJsonStorage("agri-plots", null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return buildDefaultPlots(26.8467, 80.9462);
  });

  const [completedTasks, setCompletedTasks] = useState(() => readJsonStorage("agri-tasks", []));
  const [ackedAlerts, setAckedAlerts] = useState(() => readJsonStorage("agri-alerts", []));
  const [notifPrefs, setNotifPrefs] = useState(() =>
    readJsonStorage("agri-prefs", { sms: true, pest: true, mandi: false })
  );

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        setApiHealth(await res.json());
      }
    } catch {
      // Ignore startup errors
    }
  }, []);

  const refreshWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError("");
    try {
      const res = await fetch(`/api/weather?lat=${encodeURIComponent(baseLat)}&lon=${encodeURIComponent(baseLon)}`);
      if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
      const data = await res.json();
      setWeather(data);
    } catch (err) {
      setWeatherError(err.message || "Unable to fetch live weather");
    } finally {
      setWeatherLoading(false);
    }
  }, [baseLat, baseLon]);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setApiHealth(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/weather?lat=${encodeURIComponent(baseLat)}&lon=${encodeURIComponent(baseLon)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (active) {
          setWeather(data);
          setWeatherError("");
        }
      })
      .catch((err) => {
        if (active) setWeatherError(err.message || "Unable to fetch live weather");
      });
    return () => {
      active = false;
    };
  }, [baseLat, baseLon]);

  const savePlots = useCallback((updater) => {
    setPlots((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      localStorage.setItem("agri-plots", JSON.stringify(next));
      return next;
    });
  }, []);

  const recenterDefaultPlots = useCallback(
    (lat, lon) => {
      savePlots((prev) =>
        prev.map((p) => {
          const def = INITIAL_PLOTS.find((d) => d.id === p.id);
          if (!def) return p;
          return {
            ...p,
            lat: Number((lat + def.latOffset).toFixed(4)),
            lon: Number((lon + def.lonOffset).toFixed(4)),
          };
        })
      );
    },
    [savePlots]
  );

  const setFarmLocation = useCallback(
    ({ name, lat, lon }) => {
      setLocationError("");
      updateProfile({
        ...(name ? { location: name } : {}),
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
      });
      recenterDefaultPlots(lat, lon);
    },
    [updateProfile, recenterDefaultPlots]
  );

  const detectCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by this browser. Use city search instead.");
      return Promise.resolve(null);
    }

    setLocationLoading(true);
    setLocationError("");

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lon = Number(pos.coords.longitude.toFixed(4));
          let resolvedName = `${lat}, ${lon}`;
          try {
            const res = await fetch(`/api/reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
            if (res.ok) {
              const data = await res.json();
              if (data.name) resolvedName = data.name;
            }
          } catch {
            // Keep coordinate label if reverse geocode fails
          }
          setFarmLocation({ name: resolvedName, lat, lon });
          setLocationLoading(false);
          resolve({ name: resolvedName, lat, lon });
        },
        (err) => {
          const reason =
            err.code === 1
              ? "Location permission denied. Allow location in browser/Windows settings or search your village/city below."
              : err.code === 3
                ? "GPS detection timed out. Please search your village/city below."
                : "Could not determine device location. Please search your village/city below.";
          setLocationError(reason);
          setLocationLoading(false);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  }, [setFarmLocation]);

  const addPlot = useCallback(
    (plot) => {
      savePlots((prev) => [
        ...prev,
        {
          id: `plot-${Date.now()}`,
          ndvi: 0.76,
          ...plot,
        },
      ]);
    },
    [savePlots]
  );

  const deletePlot = useCallback(
    (id) => {
      savePlots((prev) => prev.filter((p) => p.id !== id));
    },
    [savePlots]
  );

  const updatePlotMoisture = useCallback(
    (id, moisture) => {
      savePlots((prev) => prev.map((p) => (p.id === id ? { ...p, moisture } : p)));
    },
    [savePlots]
  );

  const toggleTaskDone = useCallback((taskId) => {
    setCompletedTasks((prev) => {
      const next = prev.includes(taskId) ? prev.filter((x) => x !== taskId) : [...prev, taskId];
      localStorage.setItem("agri-tasks", JSON.stringify(next));
      return next;
    });
  }, []);

  const acknowledgeAlert = useCallback((alertId) => {
    setAckedAlerts((prev) => {
      if (prev.includes(alertId)) return prev;
      const next = [...prev, alertId];
      localStorage.setItem("agri-alerts", JSON.stringify(next));
      return next;
    });
  }, []);

  const toggleNotifPref = useCallback((key) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem("agri-prefs", JSON.stringify(next));
      return next;
    });
  }, []);

  const liveAlerts = useMemo(() => {
    const list = [...(weather?.alerts || [])];
    for (const p of plots) {
      if (p.moisture < 40) {
        list.push({
          id: `moisture-${p.id}`,
          type: "moisture",
          severity: "high",
          icon: "💧",
          en: `Low soil moisture (${p.moisture}%) in ${p.name} (${p.crop}) — irrigate today`,
          hi: `${p.name} (${p.crop}) में मिट्टी की नमी कम (${p.moisture}%) — आज सिंचाई करें`,
        });
      }
    }
    return list;
  }, [weather, plots]);

  const unackedCount = useMemo(
    () => liveAlerts.filter((a) => !ackedAlerts.includes(a.id)).length,
    [liveAlerts, ackedAlerts]
  );

  const value = {
    apiHealth,
    refreshHealth,
    weather,
    weatherLoading,
    weatherError,
    refreshWeather,
    locationLoading,
    locationError,
    setFarmLocation,
    detectCurrentLocation,
    plots,
    addPlot,
    deletePlot,
    updatePlotMoisture,
    liveAlerts,
    ackedAlerts,
    acknowledgeAlert,
    unackedCount,
    completedTasks,
    toggleTaskDone,
    notifPrefs,
    toggleNotifPref,
  };

  return <FarmDataContext.Provider value={value}>{children}</FarmDataContext.Provider>;
}
