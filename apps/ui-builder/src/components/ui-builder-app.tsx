"use client";

import { useState } from "react";

import { VolouxProvider } from "@voloux/ui";

import { useBuilderConfig } from "../hooks/use-builder-config";
import { ConfigSidebar } from "./config-sidebar";
import { PreviewWebsite } from "./preview-website";

import type { ReactElement } from "react";

export function UiBuilderApp(): ReactElement {
  const state = useBuilderConfig();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarWidthPx, setSidebarWidthPx] = useState(380);

  return (
    <div className="builder-shell">
      <ConfigSidebar
        state={state}
        collapsed={sidebarCollapsed}
        widthPx={sidebarWidthPx}
        onToggleCollapse={() => {
          setSidebarCollapsed((prev) => !prev);
        }}
        onResizeWidth={setSidebarWidthPx}
      />

      <div className="builder-preview-host">
        <VolouxProvider config={state.config} className="builder-provider-root">
          <PreviewWebsite backdropMode={state.backdropMode} viewportMode={state.viewportMode} />
        </VolouxProvider>
      </div>
    </div>
  );
}
