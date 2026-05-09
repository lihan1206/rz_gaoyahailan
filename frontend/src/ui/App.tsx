import React from "react";
import zhCN from "antd/locale/zh_CN";
import { App as AntApp, ConfigProvider, theme } from "antd";
import { ErrorBoundary } from "react-error-boundary";
import { BrowserRouter } from "react-router-dom";

import { ErrorFallback } from "./common/ErrorFallback";
import { AppRouter } from "./router/AppRouter";

export function App() {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: { colorPrimary: "#2563eb", borderRadius: 10 },
      }}
    >
      <AntApp>
        <div
          style={{
            minHeight: "100vh",
            background:
              "radial-gradient(1200px circle at 20% 0%, rgba(37,99,235,0.12), transparent 55%), radial-gradient(900px circle at 80% 20%, rgba(16,185,129,0.10), transparent 50%), linear-gradient(180deg, #ffffff, #f8fafc)",
          }}
        >
          <ErrorBoundary FallbackComponent={ErrorFallback}>
            <BrowserRouter>
              <AppRouter />
            </BrowserRouter>
          </ErrorBoundary>
        </div>
      </AntApp>
    </ConfigProvider>
  );
}

