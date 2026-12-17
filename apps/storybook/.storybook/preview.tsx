import { DocsContainer } from "@storybook/addon-docs/blocks";

import { validPresets } from "@voloux/ui/config";

import { StoryStage } from "../src/components/story-stage/index.js";
import { VolouxDocsPage } from "../src/components/voloux-docs-page/index.js";
import { volouxDarkTheme } from "../src/constants/voloux_dark_theme.js";
import { volouxLightTheme } from "../src/constants/voloux_light_theme.js";

import type { DocsContainerProps } from "@storybook/addon-docs/blocks";
import type { Preview } from "@storybook/react-vite";
import type { ReactElement } from "react";

import type { StorybookBackdropMode } from "../src/types/storybook_backdrop_mode.js";

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function readSchemeFromDocsContext(context: unknown): string | undefined {
  if (!isRecord(context)) {
    return undefined;
  }
  const store = context["store"];
  if (!isRecord(store)) {
    return undefined;
  }
  const userGlobals = store["userGlobals"];
  if (!isRecord(userGlobals)) {
    return undefined;
  }
  const globals = userGlobals["globals"];
  if (!isRecord(globals)) {
    return undefined;
  }
  const scheme = globals["scheme"];
  return typeof scheme === "string" ? scheme : undefined;
}

function VolouxDocsContainer(props: DocsContainerProps): ReactElement {
  const scheme = readSchemeFromDocsContext(props.context);
  const systemDark =
    scheme === "system" &&
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = scheme === "dark" || systemDark;

  return <DocsContainer {...props} theme={isDark ? volouxDarkTheme : volouxLightTheme} />;
}

const preview: Preview = {
  globalTypes: {
    preset: {
      name: "Preset",
      description: "Voloux surface and design preset",
      defaultValue: "elevated",
      toolbar: {
        icon: "paintbrush",
        dynamicTitle: true,
        items: [
          { value: "flat", title: "Flat" },
          { value: "elevated", title: "Elevated" },
          { value: "liquid-glass", title: "Liquid Glass" },
          { value: "outlined", title: "Outlined" },
          { value: "soft", title: "Soft" },
          { value: "neumorphic", title: "Neumorphic" },
          { value: "brutalist", title: "Brutalist" },
          { value: "high-contrast", title: "High Contrast" },
          { value: "claymorphic", title: "Claymorphic" },
          { value: "neo-brutalist", title: "Neo-Brutalist" },
          { value: "bento", title: "Bento" },
          { value: "frosted-acrylic", title: "Frosted Acrylic" },
          { value: "skeuomorphic", title: "Skeuomorphic" },
          { value: "cyber-neon", title: "Cyber Neon" },
          { value: "editorial", title: "Editorial" },
          { value: "terminal", title: "Terminal" },
        ],
      },
    },
    scheme: {
      name: "Scheme",
      description: "Color scheme",
      defaultValue: "light",
      toolbar: {
        icon: "mirror",
        dynamicTitle: true,
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
          { value: "system", title: "System" },
        ],
      },
    },
    contrast: {
      name: "Contrast",
      description: "Contrast enforcement tier",
      defaultValue: "preset",
      toolbar: {
        icon: "contrast",
        dynamicTitle: true,
        items: [
          { value: "preset", title: "Contrast: Preset" },
          { value: "standard", title: "Standard" },
          { value: "high", title: "High" },
          { value: "apca-strict", title: "APCA Strict" },
        ],
      },
    },
    density: {
      name: "Density",
      description: "Geometry density",
      defaultValue: "comfortable",
      toolbar: {
        icon: "grid",
        dynamicTitle: true,
        items: [
          { value: "compact", title: "Compact" },
          { value: "comfortable", title: "Comfortable" },
          { value: "spacious", title: "Spacious" },
        ],
      },
    },
    direction: {
      name: "Direction",
      description: "Layout reading direction",
      defaultValue: "ltr",
      toolbar: {
        icon: "paragraph",
        dynamicTitle: true,
        items: [
          { value: "ltr", title: "LTR" },
          { value: "rtl", title: "RTL" },
          { value: "auto", title: "Auto" },
        ],
      },
    },
    motionProfile: {
      name: "Motion",
      description: "Motion physics profile",
      defaultValue: "preset",
      toolbar: {
        icon: "play",
        dynamicTitle: true,
        items: [
          { value: "preset", title: "Motion: Preset" },
          { value: "snappy", title: "Snappy" },
          { value: "fluid", title: "Fluid" },
          { value: "playful", title: "Playful" },
          { value: "calm", title: "Calm" },
          { value: "instant", title: "Instant" },
        ],
      },
    },
    backdrop: {
      name: "Backdrop",
      description: "Story canvas backdrop",
      defaultValue: "auto",
      toolbar: {
        icon: "photo",
        dynamicTitle: true,
        items: [
          { value: "auto", title: "Backdrop: Auto" },
          { value: "canvas", title: "Canvas" },
          { value: "ambient-mesh", title: "Ambient Mesh" },
        ],
      },
    },
  },
  parameters: {
    layout: "fullscreen",
    a11y: { test: "todo" },
    controls: { expanded: true, matchers: { color: /(background|color)$/i, date: /Date$/i } },
    docs: {
      container: VolouxDocsContainer,
      page: VolouxDocsPage,
      toc: { headingSelector: "h2, h3", title: "On this page" },
    },
    viewport: {
      options: {
        mobile375: {
          name: "Mobile (375px)",
          styles: { width: "375px", height: "812px" },
          type: "mobile",
        },
        sm640: { name: "SM (640px)", styles: { width: "640px", height: "900px" }, type: "mobile" },
        tablet768: {
          name: "Tablet (768px)",
          styles: { width: "768px", height: "1024px" },
          type: "tablet",
        },
        lg1024: {
          name: "LG (1024px)",
          styles: { width: "1024px", height: "768px" },
          type: "desktop",
        },
        desktop1280: {
          name: "Desktop (1280px)",
          styles: { width: "1280px", height: "800px" },
          type: "desktop",
        },
      },
    },
    options: {
      storySort: {
        order: [
          "Getting Started",
          [
            "Welcome",
            "Using the Library",
            "Foundations & Tokens",
            "Configuration Reference",
            "Architecture & Presets",
            "Accessibility & Standards",
          ],
          "Design Labs",
          [
            "Configuration Playground",
            "Design Tokens & Contrast Matrix",
            "Product Showcases",
            "Motion Physics Lab",
            "Advanced Interactions Lab",
            "All 126 Components Gallery",
          ],
          "Components",
          [
            "Layout",
            "Typography",
            "Actions",
            "Forms",
            "Selection",
            "Temporal",
            "Navigation",
            "Overlays",
            "Feedback",
            "Collections",
            "Media",
            "Surfaces",
          ],
        ],
      },
    },
  },
  decorators: [
    (storyFn, context) => {
      const globals: Readonly<Record<string, unknown>> = context.globals;
      const preset = validPresets.find((item) => item === globals["preset"]) ?? "elevated";
      const scheme =
        globals["scheme"] === "dark" || globals["scheme"] === "system"
          ? globals["scheme"]
          : "light";
      const contrast =
        globals["contrast"] === "standard" ||
        globals["contrast"] === "high" ||
        globals["contrast"] === "apca-strict"
          ? globals["contrast"]
          : "preset";
      const density =
        globals["density"] === "compact" || globals["density"] === "spacious"
          ? globals["density"]
          : "comfortable";
      const direction =
        globals["direction"] === "rtl" || globals["direction"] === "auto"
          ? globals["direction"]
          : "ltr";
      const motionProfile =
        globals["motionProfile"] === "snappy" ||
        globals["motionProfile"] === "fluid" ||
        globals["motionProfile"] === "playful" ||
        globals["motionProfile"] === "calm" ||
        globals["motionProfile"] === "instant"
          ? globals["motionProfile"]
          : "preset";
      const backdrop: StorybookBackdropMode =
        globals["backdrop"] === "canvas" || globals["backdrop"] === "ambient-mesh"
          ? globals["backdrop"]
          : "auto";
      const viewMode = context.viewMode === "docs" ? "docs" : "story";
      const fullWidth =
        context.title.startsWith("Design Labs/") || context.parameters["volouxFullWidth"] === true;
      const StoryComponent = storyFn;

      return (
        <StoryStage
          preset={preset}
          scheme={scheme}
          contrast={contrast}
          density={density}
          direction={direction}
          motionProfile={motionProfile}
          backdrop={backdrop}
          viewMode={viewMode}
          fullWidth={fullWidth}
        >
          <StoryComponent />
        </StoryStage>
      );
    },
  ],
};

export default preview;
