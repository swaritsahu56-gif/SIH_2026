import { createContext, useContext, useState, useCallback } from "react";

const AuthContext = createContext(null);

const DEFAULT_USER = {
  name: "Swarit Sahu",
  role: "Farmer",
  email: "swarit@farmer.com",
  location: "Lucknow, UP",
  lat: 26.8467,
  lon: 80.9462,
  coords: "26.8467° N, 80.9462° E",
};

function readStoredUser() {
  try {
    const saved = localStorage.getItem("agri-user");
    return saved ? { ...DEFAULT_USER, ...JSON.parse(saved) } : null;
  } catch {
    return null;
  }
}

export function formatCoords(lat, lon) {
  const latDir = lat >= 0 ? "N" : "S";
  const lonDir = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const login = useCallback((email, password) => {
    if (!email.trim() || !password.trim()) return false;
    const loggedIn = { ...DEFAULT_USER, email: email.trim() };
    localStorage.setItem("agri-user", JSON.stringify(loggedIn));
    setUser(loggedIn);
    return true;
  }, []);

  const updateProfile = useCallback((patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (typeof patch.lat === "number" && typeof patch.lon === "number") {
        next.coords = formatCoords(patch.lat, patch.lon);
      }
      localStorage.setItem("agri-user", JSON.stringify(next));
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("agri-user");
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, updateProfile, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
