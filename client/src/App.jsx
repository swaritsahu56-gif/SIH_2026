import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import ProtectedRoute from "./auth/ProtectedRoute";
import AppLayout from "./components/AppLayout";
import IntroSplash from "./components/IntroSplash";
import { FarmDataProvider } from "./context/FarmDataContext";
import { LanguageProvider, useLanguage } from "./i18n/LanguageContext";
import AlertsPage from "./pages/AlertsPage";
import ChatbotPage from "./pages/ChatbotPage";
import CropCalendarPage from "./pages/CropCalendarPage";
import CropMonitoringPage from "./pages/CropMonitoringPage";
import DashboardPage from "./pages/DashboardPage";
import FieldMapPage from "./pages/FieldMapPage";
import HomePage from "./pages/HomePage";
import LanguageSelectPage from "./pages/LanguageSelectPage";
import LoginPage from "./pages/LoginPage";
import MarketPricesPage from "./pages/MarketPricesPage";
import PrecisionFarmingPage from "./pages/PrecisionFarmingPage";
import ProfitCalculatorPage from "./pages/ProfitCalculatorPage";
import RecommendationsPage from "./pages/RecommendationsPage";
import SettingsPage from "./pages/SettingsPage";
import SoilHealthPage from "./pages/SoilHealthPage";
import WeatherPage from "./pages/WeatherPage";

function AppRoutes() {
  const { lang } = useLanguage();
  const [showIntro, setShowIntro] = useState(() => !sessionStorage.getItem("agri-intro-seen"));

  const handleReplayIntro = () => {
    sessionStorage.removeItem("agri-intro-seen");
    setShowIntro(true);
  };

  return (
    <>
      {showIntro && <IntroSplash onDone={() => setShowIntro(false)} />}
      {!lang ? (
        <LanguageSelectPage />
      ) : (
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<HomePage onReplayIntro={handleReplayIntro} />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="crop" element={<CropMonitoringPage />} />
            <Route path="weather" element={<WeatherPage />} />
            <Route path="field-map" element={<FieldMapPage />} />
            <Route path="precision" element={<PrecisionFarmingPage />} />
            <Route path="soil-health" element={<SoilHealthPage />} />
            <Route path="crop-calendar" element={<CropCalendarPage />} />
            <Route path="recommendations" element={<RecommendationsPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="chatbot" element={<ChatbotPage />} />
            <Route path="market" element={<MarketPricesPage />} />
            <Route path="profit" element={<ProfitCalculatorPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      )}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <FarmDataProvider>
            <AppRoutes />
          </FarmDataProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
