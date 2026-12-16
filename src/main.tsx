import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import { ArtPreview } from "./art/ArtPreview";
import "./styles.css";
import { applyTheme, loadSettings } from "./app/settings";

applyTheme(loadSettings().theme);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {import.meta.env.DEV && location.hash === "#art-preview" ? <ArtPreview /> : <App />}
  </React.StrictMode>,
);
