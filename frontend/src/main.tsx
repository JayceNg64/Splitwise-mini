import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/play/400.css";
import "@fontsource/play/700.css";
import "./styles/tokens.css";
import "./styles/globals.css";
import "./styles/details.css";
import "./styles/theme.css";
import { App } from "./app/App";
import { AppProvider } from "./app/providers";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
