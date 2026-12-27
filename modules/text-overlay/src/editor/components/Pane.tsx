import React from "react";

interface PaneProps {
  title: string;
  children: React.ReactNode;
}

/** One side of the editor: a title bar, and content that fills the rest. */
export const Pane: React.FC<PaneProps> = ({ title, children }) => (
  <div className="h-full w-full flex flex-col bg-gray-900">
    <div className="px-4 py-2 bg-gray-800 border-b border-gray-700 text-sm text-gray-300 font-medium">
      {title}
    </div>
    {children}
  </div>
);
