import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/editor/App";
import { LoadError } from "@/editor/components/LoadError";
import "@/editor/index.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element not found");
}

const root = createRoot(container);

// Monaco comes before the app, which cannot work without it. It is loaded
// dynamically because a failed static import would leave the page blank.
import("@/editor/lib/setup-monaco").then(
  () =>
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    ),
  (cause: unknown) => {
    console.error(cause);
    root.render(
      <LoadError reason={cause instanceof Error ? cause.message : String(cause)} />
    );
  }
);
