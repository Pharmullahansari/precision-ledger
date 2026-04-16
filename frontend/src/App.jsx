import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import LayoutWrapper from "./components/LayoutWrapper";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import Suppliers from "./pages/Suppliers";

import Users from "./pages/Users";

import CreateAsset from "./pages/CreateAsset";
import Invoice from "./pages/Invoice";
import Billing from "./pages/Billing";
import Invoices from "./pages/Invoices";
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
                <ProtectedRoute>
                  <LayoutWrapper>
                    <CreateAsset />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />

            <Route
              path="/edit-asset/:id"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <CreateAsset />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />


            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <LayoutWrapper>
                    <Dashboard />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <Inventory />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />
            <Route
              path="/suppliers"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <Suppliers />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />

            <Route
              path="/users"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <LayoutWrapper>
                    <Users />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />

            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <Settings />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />
            <Route
              path="/support"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <Support />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />
            {/* Public invoice view - removed ProtectedRoute so navigation from Customers works without redirecting to login */}
            <Route
              path="/invoice"
              element={
                <LayoutWrapper>
                  <Invoice />
                </LayoutWrapper>
              }
            />

            <Route
              path="/billing"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <Billing />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />

            <Route
              path="/invoices"
              element={
                <ProtectedRoute>
                  <LayoutWrapper>
                    <Invoices />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CurrencyProvider>
    </AuthProvider>
  );
}