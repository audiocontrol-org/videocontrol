import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/editor/App";
import { LoadError } from "@/editor/components/LoadError";
import { errorReason } from "@/utils/error-reason";
import "@/editor/index.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element not found");
}

const root = createRoot(container);
root.render(
  <p role="status" className="h-screen p-4 bg-gray-900 text-gray-300">
    Loading editor...
  </p>
);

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
    root.render(<LoadError reason={errorReason(cause)} />);
  }
);
