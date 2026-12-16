import { useMemo, useState } from "react";
import { SELECT_STORY } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";

import {
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Chip,
  CodeBlock,
  CopyButton,
  Grid,
  Heading,
  Icon,
  ProgressRing,
  SegmentedControl,
  Stack,
  StatCard,
  Surface,
  Switch,
  Tabs,
  Text,
  TextField,
  VolouxProvider,
} from "@voloux/ui";

import { ambientMeshBackground } from "../constants/ambient-mesh-background.js";
import { welcomeShowcasePresets } from "../constants/welcome-showcase-presets.js";

import type { ReactElement } from "react";

import type { BootstrapIconName } from "@voloux/ui";
import type { VolouxConfig } from "@voloux/ui/config";

import type { WelcomePresetCard } from "../types/welcome-preset-card.js";

type PackageManagerId = "pnpm" | "npm" | "yarn" | "bun";
type PreviewScheme = "light" | "dark";

interface DomainDirectoryEntry {
  readonly name: string;
  readonly count: number;
  readonly icon: BootstrapIconName;
  readonly flagships: string;
  readonly storyId: string;
}

interface LabLaunchEntry {
  readonly title: string;
  readonly badge: string;
  readonly description: string;
  readonly icon: BootstrapIconName;
  readonly storyId: string;
}

const SHELL_CONFIG: VolouxConfig = {
  $schema: "https://voloux.dev/schemas/config-v1.json",
  version: "1.0",
  preset: "elevated",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
  geometry: { spacingUnit: 4, radiusBase: 12 },
  color: { scheme: "light", contrast: "standard" },
};

const DOMAIN_DIRECTORY: readonly DomainDirectoryEntry[] = [
  {
    name: "Layout",
    count: 10,
    icon: "grid-1x2",
    flagships: "Surface, Stack, Grid, SplitPane",
    storyId: "components-layout-surface--playground",
  },
  {
    name: "Typography",
    count: 7,
    icon: "fonts",
    flagships: "Heading, Text, CodeBlock, Kbd",
    storyId: "components-typography-heading--playground",
  },
  {
    name: "Actions",
    count: 10,
    icon: "lightning-charge",
    flagships: "Button, SplitButton, CopyButton, ActionBar",
    storyId: "components-actions-button--playground",
  },
  {
    name: "Forms",
    count: 14,
    icon: "input-cursor-text",
    flagships: "TextField, CurrencyInput, OtpInput, RichTextEditor",
    storyId: "components-forms-textfield--playground",
  },
  {
    name: "Selection",
    count: 14,
    icon: "ui-checks",
    flagships: "Select, Combobox, SegmentedControl, Switch",
    storyId: "components-selection-select--playground",
  },
  {
    name: "Temporal",
    count: 6,
    icon: "calendar3",
    flagships: "Calendar, DateRangePicker, ScheduleView, TimePicker",
    storyId: "components-temporal-calendar--playground",
  },
  {
    name: "Navigation",
    count: 12,
    icon: "compass",
    flagships: "CommandPalette, Sidebar, Tabs, NavigationRail",
    storyId: "components-navigation-commandpalette--playground",
  },
  {
    name: "Overlays",
    count: 11,
    icon: "layers",
    flagships: "Modal, Drawer, BottomSheet, Popover",
    storyId: "components-overlays-modal--playground",
  },
  {
    name: "Feedback",
    count: 11,
    icon: "bell",
    flagships: "Toast, Alert, ProgressRing, Skeleton",
    storyId: "components-feedback-toast--playground",
  },
  {
    name: "Collections",
    count: 14,
    icon: "table",
    flagships: "DataTable, KanbanBoard, Card, StatCard",
    storyId: "components-collections-datatable--playground",
  },
  {
    name: "Media",
    count: 10,
    icon: "bar-chart-line",
    flagships: "ChartSuite, Icon, QrCode, ImageCropper",
    storyId: "components-media-chartsuite--playground",
  },
  {
    name: "Surfaces",
    count: 7,
    icon: "chat-dots",
    flagships: "ChatThread, StreamingMessage, DiffViewer, PricingTable",
    storyId: "components-surfaces-chatthread--playground",
  },
];

const DESIGN_LABS: readonly LabLaunchEntry[] = [
  {
    title: "Product Showcases",
    badge: "Flagship",
    description:
      "Full application screens—billing, issue tracking, AI chat, and mobile commerce—live under any preset.",
    icon: "window-desktop",
    storyId: "design-labs-product-showcases",
  },
  {
    title: "Configuration Playground",
    badge: "15 Axes",
    description:
      "Interactive controls for every voloux.config.json axis, side-by-side 16-preset matrix, and concentric radii.",
    icon: "sliders",
    storyId: "design-labs-configuration-playground--all-config-inputs",
  },
  {
    title: "Brand Fidelity Benchmark",
    badge: "76 Brands",
    description:
      "76 real-world product profiles calibrated at 99.84% fidelity across presets without custom component CSS.",
    icon: "award",
    storyId: "design-labs-brand-fidelity-benchmark--all-sixteen-brands",
  },
  {
    title: "Design Tokens & Contrast Matrix",
    badge: "OKLCH",
    description:
      "8 × 12 perceptual OKLCH tonal ramps, WCAG 2.2 + APCA Lc audit table, and CSS / Tailwind / Native emitters.",
    icon: "palette",
    storyId: "design-labs-design-tokens-contrast-matrix--token-matrix-explorer",
  },
  {
    title: "Motion Physics Lab",
    badge: "RK4 Springs",
    description:
      "Five physics profiles, spring curve plotter, presence transitions, sliding indicators, and rolling numerals.",
    icon: "cpu",
    storyId: "design-labs-motion-physics-lab--spring-physics-lab",
  },
  {
    title: "Advanced Interactions Lab",
    badge: "Gestures",
    description:
      "Drag-and-drop sorting, resizable split panes, mobile swipe mechanics, and modifier-key scrubbing.",
    icon: "hand-index-thumb",
    storyId: "design-labs-advanced-interactions-lab--drag-and-drop-showcase",
  },
  {
    title: "All 126 Components Gallery",
    badge: "Catalog",
    description:
      "Searchable, domain-filterable catalog rendering all 126 components live under your active configuration.",
    icon: "collection",
    storyId: "design-labs-all-126-components-gallery--complete-catalog",
  },
];

const PACKAGE_MANAGER_OPTIONS = [
  { value: "pnpm", label: "pnpm" },
  { value: "npm", label: "npm" },
  { value: "yarn", label: "yarn" },
  { value: "bun", label: "bun" },
] as const;

const SCHEME_OPTIONS = [
  { value: "light", label: "Light", icon: <Icon name="sun" size="xs" /> },
  { value: "dark", label: "Dark", icon: <Icon name="moon" size="xs" /> },
] as const;

const REACT_USAGE_SNIPPET = `import { Button, Card, Heading, Stack, VolouxProvider } from "@voloux/ui";
import config from "./voloux.config.json";

export function App() {
  return (
    <VolouxProvider config={config}>
      <Card header={<Heading level={3}>Workspace Ready</Heading>}>
        <Stack direction="horizontal" gap="3">
          <Button emphasis="solid">Deploy Theme</Button>
          <Button emphasis="soft">Audit Contrast</Button>
        </Stack>
      </Card>
    </VolouxProvider>
  );
}`;

function navigateToStory(storyId: string): void {
  addons.getChannel().emit(SELECT_STORY, { storyId });
}

function getDefaultScheme(card: WelcomePresetCard): PreviewScheme {
  return card.config.color?.scheme === "dark" ? "dark" : "light";
}

function isTranslucentPreset(preset: VolouxConfig["preset"]): boolean {
  return preset === "liquid-glass" || preset === "frosted-acrylic";
}

function buildInstallSnippet(pm: PackageManagerId, presetName: VolouxConfig["preset"]): string {
  switch (pm) {
    case "pnpm": {
      return `pnpm add @voloux/ui\npnpm exec voloux-ui init --preset ${presetName}\npnpm exec voloux-ui audit-contrast`;
    }
    case "npm": {
      return `npm install @voloux/ui\nnpx voloux-ui init --preset ${presetName}\nnpx voloux-ui audit-contrast`;
    }
    case "yarn": {
      return `yarn add @voloux/ui\nyarn voloux-ui init --preset ${presetName}\nyarn voloux-ui audit-contrast`;
    }
    case "bun": {
      return `bun add @voloux/ui\nbunx voloux-ui init --preset ${presetName}\nbunx voloux-ui audit-contrast`;
    }
  }
}

export function WelcomeHeroShowcase(): ReactElement {
  const initialCard = welcomeShowcasePresets[0];
  const [selectedId, setSelectedId] = useState<string>(initialCard?.id ?? "elevated");
  const [previewScheme, setPreviewScheme] = useState<PreviewScheme>(
    initialCard !== undefined ? getDefaultScheme(initialCard) : "light",
  );
  const [packageManager, setPackageManager] = useState<PackageManagerId>("pnpm");
  const [activePreviewTab, setActivePreviewTab] = useState<string>("workspace");
  const [workspaceName, setWorkspaceName] = useState<string>("voloux-production");
  const [concentricEnabled, setConcentricEnabled] = useState<boolean>(true);
  const [apcaGuardEnabled, setApcaGuardEnabled] = useState<boolean>(true);
  const [releaseScore, setReleaseScore] = useState<number>(92);

  const activeCard = useMemo<WelcomePresetCard>(() => {
    const found = welcomeShowcasePresets.find((item) => item.id === selectedId);
    if (found !== undefined) {
      return found;
    }
    return (
      welcomeShowcasePresets[0] ?? {
        id: "elevated",
        label: "Elevated",
        category: "preset",
        tagline: "Layered shadows, paper material, and subtle hairlines",
        config: SHELL_CONFIG,
      }
    );
  }, [selectedId]);

  const effectiveConfig = useMemo<VolouxConfig>(
    () => ({ ...activeCard.config, color: { ...activeCard.config.color, scheme: previewScheme } }),
    [activeCard, previewScheme],
  );

  const serializedConfig = useMemo<string>(
    () => JSON.stringify(effectiveConfig, null, 2),
    [effectiveConfig],
  );

  const installSnippet = useMemo<string>(
    () => buildInstallSnippet(packageManager, effectiveConfig.preset),
    [packageManager, effectiveConfig.preset],
  );

  const useAmbientBackdrop = isTranslucentPreset(effectiveConfig.preset);

  const handleSelectPreset = (card: WelcomePresetCard): void => {
    setSelectedId(card.id);
    setPreviewScheme(getDefaultScheme(card));
  };

  const handleSchemeChange = (value: string): void => {
    if (value === "light" || value === "dark") {
      setPreviewScheme(value);
    }
  };

  const handlePackageManagerChange = (value: string): void => {
    if (value === "pnpm" || value === "npm" || value === "yarn" || value === "bun") {
      setPackageManager(value);
    }
  };

  const previewTabs = useMemo(
    () => [
      {
        value: "workspace",
        label: "Controls",
        content: (
          <Stack direction="vertical" gap="3" style={{ paddingTop: 12 }}>
            <TextField
              label="Workspace Config"
              value={workspaceName}
              onChange={setWorkspaceName}
              placeholder="voloux-production"
              size="sm"
            />
            <Switch
              label="Concentric nested radii"
              checked={concentricEnabled}
              onCheckedChange={(checked) => {
                setConcentricEnabled(checked);
                setReleaseScore(checked ? 92 : 76);
              }}
              size="sm"
            />
            <Checkbox
              label="Enforce APCA + WCAG contrast guard"
              checked={apcaGuardEnabled}
              onCheckedChange={setApcaGuardEnabled}
              size="sm"
            />
          </Stack>
        ),
      },
      {
        value: "metrics",
        label: "Telemetry",
        content: (
          <Stack direction="vertical" gap="3" style={{ paddingTop: 12 }}>
            <Grid columns={2} gap="3">
              <StatCard
                label="Contrast Pass"
                value={apcaGuardEnabled ? "100%" : "94%"}
                delta="WCAG + APCA"
                deltaTone="success"
              />
              <StatCard label="Bundle Deps" value="0" delta="Zero runtime" deltaTone="brand" />
            </Grid>
            <Surface tier="recessed" padding="3" radius="md">
              <Stack direction="horizontal" align="center" justify="between" gap="3">
                <Stack direction="vertical" gap="1">
                  <Text size="xs" weight="semibold">
                    {activeCard.label} Token Parity
                  </Text>
                  <Text size="xs" muted>
                    Preset: {effectiveConfig.preset} · Base {effectiveConfig.geometry.radiusBase}px
                  </Text>
                </Stack>
                <ProgressRing value={releaseScore} size={56} showLabel tone="brand" />
              </Stack>
            </Surface>
          </Stack>
        ),
      },
    ],
    [
      activeCard.label,
      apcaGuardEnabled,
      concentricEnabled,
      effectiveConfig.geometry.radiusBase,
      effectiveConfig.preset,
      releaseScore,
      workspaceName,
    ],
  );

  return (
    <VolouxProvider config={SHELL_CONFIG}>
      <div
        style={{
          background: "var(--vx-canvas)",
          color: "var(--vx-fg)",
          minHeight: "100vh",
          fontFamily: "var(--vx-font-sans)",
        }}
      >
        <div
          data-vx-welcome-page="true"
          style={{ maxWidth: 1240, margin: "0 auto", padding: "36px 24px 72px" }}
        >
          <Stack direction="vertical" gap="8">
            {/* Section 1: Editorial Hero + Live Interactive Preview */}
            <Stack direction="vertical" gap="5">
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))",
                  gap: 28,
                  alignItems: "start",
                }}
              >
                {/* Left Column: Brand Value Proposition & CTAs */}
                <Stack direction="vertical" gap="5">
                  <Stack direction="horizontal" align="center" gap="2" wrap>
                    <Surface
                      tier="raised"
                      emphasis="soft"
                      tone="brand"
                      radius="full"
                      padding="2"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        paddingInline: 12,
                      }}
                    >
                      <Icon name="gem" size="xs" />
                      <Text size="xs" weight="semibold">
                        @voloux/ui · v1.0
                      </Text>
                    </Surface>
                    <Badge label="React Web + React Native" emphasis="outline" tone="neutral" />
                    <Badge label="Zero Runtime Deps" emphasis="soft" tone="success" />
                  </Stack>

                  <Stack direction="vertical" gap="3">
                    <Heading level={1} size="displayMd" style={{ lineHeight: 1.08 }}>
                      One JSON config. 126 components. 16 visual languages.
                    </Heading>
                    <Text size="md" muted style={{ maxWidth: 560, lineHeight: 1.6 }}>
                      Voloux compiles a single declarative <code>voloux.config.json</code> into
                      perceptually uniform OKLCH ramps, WCAG 2.2 + APCA contrast pairs, concentric
                      radii, optical surface recipes, and RK4 spring physics—uniformly across Web
                      and React Native.
                    </Text>
                  </Stack>

                  <Stack direction="horizontal" gap="2" wrap>
                    <Badge label="126 Components" emphasis="soft" tone="brand" />
                    <Badge label="16 Surface Presets" emphasis="soft" tone="secondary" />
                    <Badge label="2,078 Bootstrap Icons" emphasis="soft" tone="info" />
                    <Badge label="99.84% · 76-Brand Fidelity" emphasis="soft" tone="success" />
                  </Stack>

                  <Stack direction="horizontal" gap="3" wrap>
                    <Button
                      emphasis="solid"
                      tone="brand"
                      trailingIcon={<Icon name="arrow-right" size="xs" />}
                      onPress={() => {
                        navigateToStory("design-labs-product-showcases");
                      }}
                    >
                      Explore Product Showcases
                    </Button>
                    <Button
                      emphasis="soft"
                      tone="brand"
                      leadingIcon={<Icon name="sliders" size="xs" />}
                      onPress={() => {
                        navigateToStory("design-labs-configuration-playground--all-config-inputs");
                      }}
                    >
                      Open Config Playground
                    </Button>
                    <Button
                      emphasis="outline"
                      onPress={() => {
                        navigateToStory("design-labs-all-126-components-gallery--complete-catalog");
                      }}
                    >
                      All 126 Components
                    </Button>
                    <Button
                      emphasis="ghost"
                      onPress={() => {
                        navigateToStory("design-labs-brand-fidelity-benchmark--all-sixteen-brands");
                      }}
                    >
                      76-Brand Benchmark
                    </Button>
                  </Stack>
                </Stack>

                {/* Right Column: Live Interactive VolouxProvider Preview */}
                <Surface
                  tier="recessed"
                  radius="xl"
                  padding="2"
                  style={{ overflow: "hidden", minWidth: 0 }}
                >
                  <VolouxProvider config={effectiveConfig}>
                    <div
                      style={{
                        background: useAmbientBackdrop
                          ? ambientMeshBackground[previewScheme]
                          : "var(--vx-canvas)",
                        color: "var(--vx-fg)",
                        borderRadius: "calc(var(--vx-radius-xl, 16px) - 4px)",
                        padding: 20,
                        transition: "background 220ms ease",
                      }}
                    >
                      <Card
                        header={
                          <Stack direction="horizontal" align="center" justify="between" gap="3">
                            <Stack direction="horizontal" align="center" gap="3">
                              <Avatar name="Elena Vance" presence="online" size="md" />
                              <Stack direction="vertical" gap="1">
                                <Heading level={4} size="sm">
                                  Release Readiness
                                </Heading>
                                <Text size="xs" muted>
                                  {activeCard.label} · {previewScheme === "dark" ? "Dark" : "Light"}{" "}
                                  · {effectiveConfig.preset}
                                </Text>
                              </Stack>
                            </Stack>
                            <Badge
                              label={
                                activeCard.category === "brand" ? "Brand Profile" : "Surface Preset"
                              }
                              tone="brand"
                            />
                          </Stack>
                        }
                        footer={
                          <Stack
                            direction="horizontal"
                            align="center"
                            justify="between"
                            gap="2"
                            wrap
                          >
                            <Stack direction="horizontal" gap="2">
                              <Button
                                size="sm"
                                emphasis="solid"
                                onPress={() => {
                                  setReleaseScore((prev) => (prev >= 100 ? 84 : prev + 4));
                                }}
                              >
                                Run Audit ({releaseScore}%)
                              </Button>
                              <Button
                                size="sm"
                                emphasis="soft"
                                onPress={() => {
                                  setWorkspaceName("voloux-production");
                                  setConcentricEnabled(true);
                                  setApcaGuardEnabled(true);
                                  setReleaseScore(92);
                                }}
                              >
                                Reset
                              </Button>
                            </Stack>
                            <CopyButton
                              value={serializedConfig}
                              label="Copy JSON"
                              copiedLabel="Copied"
                              size="sm"
                              emphasis="outline"
                            />
                          </Stack>
                        }
                      >
                        <Tabs
                          items={previewTabs}
                          value={activePreviewTab}
                          onChange={setActivePreviewTab}
                          ariaLabel="Live preview workspace tabs"
                        />
                      </Card>
                    </div>
                  </VolouxProvider>
                </Surface>
              </div>

              {/* Live Preset & Brand Switcher Pill Bar + Light/Dark Toggle */}
              <Surface tier="raised" radius="lg" padding="4">
                <Stack direction="vertical" gap="3">
                  <Stack direction="horizontal" align="center" justify="between" gap="3" wrap>
                    <Stack direction="vertical" gap="1">
                      <Text size="sm" weight="semibold">
                        Live Preset & Brand Switcher
                      </Text>
                      <Text size="xs" muted>
                        {activeCard.label}: {activeCard.tagline}
                      </Text>
                    </Stack>
                    <SegmentedControl
                      options={SCHEME_OPTIONS}
                      value={previewScheme}
                      onChange={handleSchemeChange}
                      size="sm"
                      ariaLabel="Preview color scheme"
                    />
                  </Stack>

                  <Stack direction="horizontal" gap="2" wrap>
                    {welcomeShowcasePresets.map((card) => (
                      <Chip
                        key={card.id}
                        label={card.label}
                        selected={card.id === activeCard.id}
                        variant={card.category === "brand" ? "filter" : "choice"}
                        tone={card.category === "brand" ? "secondary" : "brand"}
                        onPress={() => {
                          handleSelectPreset(card);
                        }}
                      />
                    ))}
                  </Stack>
                </Stack>
              </Surface>
            </Stack>

            {/* Section 2: 3-Step Interactive Quick Start */}
            <Stack direction="vertical" gap="4">
              <Stack direction="vertical" gap="1">
                <Text variant="overline" tone="brand" weight="semibold">
                  Quick Start
                </Text>
                <Heading level={2} size="lg">
                  Ship a themed application in three steps
                </Heading>
                <Text size="sm" muted>
                  Commands and JSON below stay synchronized with the active{" "}
                  <strong>{activeCard.label}</strong> selection above.
                </Text>
              </Stack>

              <Grid minColumnWidth={320} gap="4">
                <Surface tier="raised" radius="lg" padding="5">
                  <Stack direction="vertical" gap="3">
                    <Stack direction="horizontal" align="center" justify="between" gap="2">
                      <Badge label="Step 1" tone="brand" emphasis="soft" />
                      <SegmentedControl
                        options={PACKAGE_MANAGER_OPTIONS}
                        value={packageManager}
                        onChange={handlePackageManagerChange}
                        size="sm"
                        ariaLabel="Package manager"
                      />
                    </Stack>
                    <Heading level={3} size="sm">
                      Install & Initialize
                    </Heading>
                    <Text size="xs" muted>
                      Add <code>@voloux/ui</code>, scaffold a starter config for the active preset,
                      and run the contrast audit.
                    </Text>
                    <CodeBlock code={installSnippet} language="bash" title="Terminal" copyable />
                  </Stack>
                </Surface>

                <Surface tier="raised" radius="lg" padding="5">
                  <Stack direction="vertical" gap="3">
                    <Stack direction="horizontal" align="center" justify="between" gap="2">
                      <Badge label="Step 2" tone="brand" emphasis="soft" />
                      <Badge label={activeCard.label} tone="neutral" emphasis="outline" />
                    </Stack>
                    <Heading level={3} size="sm">
                      Configure One JSON File
                    </Heading>
                    <Text size="xs" muted>
                      Live <code>voloux.config.json</code> driving the preview stage above.
                    </Text>
                    <CodeBlock
                      code={serializedConfig}
                      language="json"
                      title="voloux.config.json"
                      copyable
                      maxLines={14}
                    />
                  </Stack>
                </Surface>

                <Surface tier="raised" radius="lg" padding="5">
                  <Stack direction="vertical" gap="3">
                    <Stack direction="horizontal" align="center" justify="between" gap="2">
                      <Badge label="Step 3" tone="brand" emphasis="soft" />
                      <Badge label="Web + Native" tone="success" emphasis="soft" />
                    </Stack>
                    <Heading level={3} size="sm">
                      Wrap With VolouxProvider
                    </Heading>
                    <Text size="xs" muted>
                      Render any of the 126 components with automatic OKLCH tokens and spring
                      physics.
                    </Text>
                    <CodeBlock
                      code={REACT_USAGE_SNIPPET}
                      language="tsx"
                      title="src/app.tsx"
                      copyable
                      maxLines={14}
                    />
                  </Stack>
                </Surface>
              </Grid>
            </Stack>

            {/* Section 3: 12-Domain Component Explorer Grid */}
            <Stack direction="vertical" gap="4">
              <Stack direction="horizontal" align="end" justify="between" gap="3" wrap>
                <Stack direction="vertical" gap="1">
                  <Text variant="overline" tone="brand" weight="semibold">
                    Component Directory
                  </Text>
                  <Heading level={2} size="lg">
                    126 components across 12 architectural domains
                  </Heading>
                  <Text size="sm" muted>
                    Every component shares headless state machines, ARIA/Native accessibility
                    contracts, and live configuration parity.
                  </Text>
                </Stack>
                <Button
                  size="sm"
                  emphasis="soft"
                  trailingIcon={<Icon name="arrow-right" size="xs" />}
                  onPress={() => {
                    navigateToStory("design-labs-all-126-components-gallery--complete-catalog");
                  }}
                >
                  Browse Full Gallery
                </Button>
              </Stack>

              <Grid minColumnWidth={280} gap="4">
                {DOMAIN_DIRECTORY.map((domain) => (
                  <Card
                    key={domain.name}
                    interactive
                    onPress={() => {
                      navigateToStory(domain.storyId);
                    }}
                    ariaLabel={`Explore ${domain.name} domain (${domain.count} components)`}
                  >
                    <Stack direction="vertical" gap="3">
                      <Stack direction="horizontal" align="center" justify="between" gap="2">
                        <Stack direction="horizontal" align="center" gap="2">
                          <Surface
                            tier="recessed"
                            tone="brand"
                            emphasis="soft"
                            radius="md"
                            padding="2"
                            style={{ display: "inline-flex", alignItems: "center" }}
                          >
                            <Icon name={domain.icon} size="sm" />
                          </Surface>
                          <Heading level={3} size="sm">
                            {domain.name}
                          </Heading>
                        </Stack>
                        <Badge label={String(domain.count)} tone="brand" emphasis="soft" />
                      </Stack>
                      <Text size="xs" muted>
                        {domain.flagships}
                      </Text>
                      <Stack direction="horizontal" align="center" gap="1">
                        <Text size="xs" weight="semibold" tone="brand">
                          Inspect flagship story
                        </Text>
                        <Icon name="arrow-right" size="xs" />
                      </Stack>
                    </Stack>
                  </Card>
                ))}
              </Grid>
            </Stack>

            {/* Section 4: Design Labs Launchpad */}
            <Stack direction="vertical" gap="4">
              <Stack direction="vertical" gap="1">
                <Text variant="overline" tone="brand" weight="semibold">
                  Interactive Design Labs
                </Text>
                <Heading level={2} size="lg">
                  Stress-test tokens, physics, optics, and brand fidelity
                </Heading>
                <Text size="sm" muted>
                  Open any lab below or click <strong>Voloux Config Studio</strong> in the
                  bottom-right of any story canvas to tune every axis live.
                </Text>
              </Stack>

              <Grid minColumnWidth={300} gap="4">
                {DESIGN_LABS.map((lab) => (
                  <Card
                    key={lab.title}
                    interactive
                    onPress={() => {
                      navigateToStory(lab.storyId);
                    }}
                    ariaLabel={`Open ${lab.title}`}
                  >
                    <Stack direction="vertical" gap="3">
                      <Stack direction="horizontal" align="center" justify="between" gap="2">
                        <Surface
                          tier="recessed"
                          tone="brand"
                          emphasis="soft"
                          radius="md"
                          padding="2"
                          style={{ display: "inline-flex", alignItems: "center" }}
                        >
                          <Icon name={lab.icon} size="sm" />
                        </Surface>
                        <Badge label={lab.badge} tone="neutral" emphasis="outline" />
                      </Stack>
                      <Heading level={3} size="sm">
                        {lab.title}
                      </Heading>
                      <Text size="xs" muted style={{ lineHeight: 1.55 }}>
                        {lab.description}
                      </Text>
                      <Stack direction="horizontal" align="center" gap="1">
                        <Text size="xs" weight="semibold" tone="brand">
                          Launch lab
                        </Text>
                        <Icon name="arrow-right" size="xs" />
                      </Stack>
                    </Stack>
                  </Card>
                ))}
              </Grid>
            </Stack>
          </Stack>
        </div>
      </div>
    </VolouxProvider>
  );
}
