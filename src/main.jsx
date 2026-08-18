import "./i18n/register";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { validateEnv } from "./utils/env";
import { registerServiceWorker } from "./utils/registerServiceWorker";
import "./index.css";
import App from "./App.jsx";

validateEnv();
registerServiceWorker();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
