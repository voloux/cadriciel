"use client";

import { VolouxProvider } from "@voloux/ui";
import { useMvcController } from "@voloux/ui/core";

import { useBuilderConfig } from "../../../builder-config/index.ts";
import { ConfigSidebar } from "../../config-sidebar/index.ts";
import { PreviewWebsite } from "../../preview-website/index.ts";
import { UiBuilderAppController } from "../controllers/ui_builder_app_controller.ts";

import type { ReactElement } from "react";

import type { UiBuilderAppState } from "../types/ui_builder_app_state.ts";

export function UiBuilderApp(): ReactElement {
  const [configState, configController] = useBuilderConfig();
  const [appState, appController] = useMvcController<UiBuilderAppState, UiBuilderAppController>(
    () => new UiBuilderAppController(),
  );

  return (
    <div className="builder-shell">
      <ConfigSidebar
        configState={configState}
        configController={configController}
        collapsed={appState.sidebarCollapsed}
        widthPx={appState.sidebarWidthPx}
        onToggleCollapse={() => {
          appController.toggleSidebarCollapse();
        }}
        onResizeWidth={(nextWidth) => {
          appController.resizeSidebarWidth(nextWidth);
        }}
      />

      <div className="builder-preview-host">
        <VolouxProvider config={configState.config} className="builder-provider-root">
          <PreviewWebsite
            backdropMode={configState.backdropMode}
            viewportMode={configState.viewportMode}
          />
        </VolouxProvider>
      </div>
    </div>
  );
}
