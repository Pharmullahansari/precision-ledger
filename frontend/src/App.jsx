import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import LayoutWrapper from "./components/LayoutWrapper";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import Suppliers from "./pages/Suppliers";
import Customers from "./pages/Customers";
import Billing from "./pages/Billing";
import CreateAsset from "./pages/CreateAsset";
import Settings from "./pages/Settings";
import Support from "./pages/Support";

export default function App() {
  return (
    <AuthProvider>
      <CurrencyProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Routes with Layout */}
            <Route
              path="/create-asset"
              element={
                <LayoutWrapper>
                  <CreateAsset />
                </LayoutWrapper>
              }
            />


            <Route
              path="/dashboard"
              element={
                <LayoutWrapper>
                  <Dashboard />
                </LayoutWrapper>
              }
            />
            <Route
              path="/inventory"
              element={
                <LayoutWrapper>
                  <Inventory />
                </LayoutWrapper>
              }
            />
            <Route
              path="/suppliers"
              element={
                <LayoutWrapper>
                  <Suppliers />
                </LayoutWrapper>
              }
            />
            <Route
              path="/customers"
              element={
                <LayoutWrapper>
                  <Customers />
                </LayoutWrapper>
              }
            />
            <Route
              path="/billing"
              element={
                <LayoutWrapper>
                  <Billing />
                </LayoutWrapper>
              }
            />
            <Route
              path="/settings"
              element={
                <LayoutWrapper>
                  <Settings />
                </LayoutWrapper>
              }
            />
            <Route
              path="/support"
              element={
                <LayoutWrapper>
                  <Support />
                </LayoutWrapper>
              }
            />

            {/* Catch-all - redirect to dashboard */}
            {/* <Route path="*" element={<Navigate to="/dashboard" replace />} /> */}
          </Routes>
        </BrowserRouter>
      </CurrencyProvider>
    </AuthProvider>
  );
}