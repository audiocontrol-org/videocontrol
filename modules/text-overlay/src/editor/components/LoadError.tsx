import React from "react";

interface LoadErrorProps {
  reason: string;
}

export const LoadError: React.FC<LoadErrorProps> = ({ reason }) => (
  <div
    role="alert"
    className="h-screen w-screen flex flex-col items-center justify-center gap-2 p-8 bg-gray-900 text-red-100"
  >
    <p className="font-semibold">The editor could not be loaded</p>
    <p className="text-sm font-mono">{reason}</p>
    <p className="text-sm">Rebuild it or restart its server, then reload this page.</p>
  </div>
);
