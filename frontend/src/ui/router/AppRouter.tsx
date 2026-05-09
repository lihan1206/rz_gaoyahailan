import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { LoginPage } from "../screens/LoginPage";
import { InspectionDetailPage } from "../screens/InspectionDetailPage";
import { InspectionsPage } from "../screens/InspectionsPage";
import { Shell } from "../shell/Shell";
import { useAuthToken } from "../state/useAuthToken";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { token } = useAuthToken();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Shell />
          </RequireAuth>
        }
      >
        <Route index element={<InspectionsPage />} />
        <Route path="inspections/:id" element={<InspectionDetailPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

