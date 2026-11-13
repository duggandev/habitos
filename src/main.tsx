import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerServiceWorker } from "./serviceWorkerRegistration";

import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./Frontend/auth/AuthContext";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);

// Registra el Service Worker para habilitar funcionalidades PWA
registerServiceWorker();
