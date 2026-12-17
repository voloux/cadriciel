import { useMemo, useState } from "react";

import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  CodeBlock,
  Divider,
  Grid,
  Heading,
  ProgressBar,
  ProgressRing,
  Slider,
  Stack,
  StatCard,
  Surface,
  Switch,
  Tabs,
  Text,
  TextField,
  VolouxProvider,
} from "@voloux/ui";
import { ConfigController, validPresets } from "@voloux/ui/config";
import { useColorScheme } from "@voloux/ui/surface";
import { ContrastAuditController, TokenCompilerController } from "@voloux/ui/tokens";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";
import { defaultFlatConfigControls } from "../../constants/default_flat_config_controls.js";
import { defaultStorybookConfig } from "../../constants/default_storybook_config.js";
import { volouxConfigArgTypes } from "../../constants/voloux_config_arg_types.js";
import { StorybookConfigController } from "../../controllers/storybook_config_controller.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

import type { FlatConfigControls } from "../../types/flat_config_controls.js";

type MutableFlatConfigControls = {
  -readonly [K in keyof FlatConfigControls]: FlatConfigControls[K];
};

const FLAT_CONTROL_KEYS: ReadonlyArray<keyof FlatConfigControls> = Object.keys(
  defaultFlatConfigControls,
).filter((key): key is keyof FlatConfigControls => key in defaultFlatConfigControls);

function resolveEffectiveControls(controls: FlatConfigControls): FlatConfigControls {
  if (controls.preset === defaultFlatConfigControls.preset) {
    return controls;
  }
  const presetDefaults = StorybookConfigController.toFlatControls(
    ConfigController.resolve({ ...defaultStorybookConfig, preset: controls.preset }),
  );
  const merged: MutableFlatConfigControls = { ...presetDefaults };
  const applyKey = <K extends keyof FlatConfigControls>(key: K): FlatConfigControls[K] => {
    const nextValue =
      controls[key] !== defaultFlatConfigControls[key] ? controls[key] : presetDefaults[key];
    merged[key] = nextValue;
    return nextValue;
  };
  for (const key of FLAT_CONTROL_KEYS) {
    applyKey(key);
  }
  return merged;
}

function ConfigPlaygroundBackdrop({
  isGlassActive,
  direction,
  children,
}: {
  readonly isGlassActive: boolean;
  readonly direction: "ltr" | "rtl" | "auto";
  readonly children: ReactElement;
}): ReactElement {
  const resolvedScheme = useColorScheme();
  const isDarkScheme = resolvedScheme === "dark";

  return (
    <div
      dir={direction === "auto" ? undefined : direction}
      style={{
        ...(isGlassActive
          ? {
              backgroundImage: isDarkScheme
                ? ambientMeshBackground.dark
                : ambientMeshBackground.light,
            }
          : { backgroundColor: "var(--vx-canvas)" }),
        color: "var(--vx-fg)",
        padding: 20,
        borderRadius: 16,
      }}
    >
      {children}
    </div>
  );
}

function ConfigPlaygroundPreview(controls: FlatConfigControls): ReactElement {
  const effectiveControls = useMemo(() => resolveEffectiveControls(controls), [controls]);
  const config = useMemo(
    () => StorybookConfigController.fromFlatControls(effectiveControls),
    [effectiveControls],
  );
  const resolved = useMemo(() => ConfigController.resolve(config), [config]);
  const auditEntries = useMemo(
    () => ContrastAuditController.audit(TokenCompilerController.compile(resolved)),
    [resolved],
  );
  const passedCount = auditEntries.filter((entry) => entry.passed).length;

  const [workspaceName, setWorkspaceName] = useState("Voloux Design System");
  const [refractionEnabled, setRefractionEnabled] = useState(true);
  const [progressValue, setProgressValue] = useState(64);

  const isGlassActive =
    effectiveControls.preset === "liquid-glass" || effectiveControls.material === "liquid-glass";

  return (
    <VolouxProvider config={config}>
      <ConfigPlaygroundBackdrop
        isGlassActive={isGlassActive}
        direction={effectiveControls.direction}
      >
        <Stack gap="6">
          <Surface padding="6" tier="raised">
            <Stack gap="4">
              <Heading level={2}>Voloux Global Configuration Playground</Heading>
              <Text>
                Every required and optional property of voloux.config.json is exposed in the
                Controls panel below and in the floating Voloux Config Studio. Adjusting any axis
                recompiles tokens, optics, geometry, typography, and motion uniformly across all 126
                components.
              </Text>
              <Stack direction="horizontal" gap="3" wrap>
                <Button emphasis="solid">Primary Solid</Button>
                <Button emphasis="soft">Soft Action</Button>
                <Button emphasis="outline">Outline</Button>
                <Button emphasis="ghost">Ghost</Button>
                <Button emphasis="glass">Glass</Button>
                <Button emphasis="solid" tone="accent">
                  Accent Tone
                </Button>
              </Stack>
            </Stack>
          </Surface>

          <Grid minColumnWidth={260} gap="4">
            <StatCard
              label="API Availability"
              value="99.98%"
              delta="+0.12%"
              baseline={`Preset: ${effectiveControls.preset}`}
              deltaTone="success"
            />
            <StatCard
              label="Contrast Audit"
              value={`${passedCount}/${auditEntries.length}`}
              delta={effectiveControls.contrastMode}
            />
            <StatCard
              label="Density & Scheme"
              value={effectiveControls.density}
              delta={effectiveControls.colorScheme}
            />
          </Grid>

          <Grid minColumnWidth={260} gap="4">
            <Card header="Interactive Controls Preview">
              <Stack gap="4">
                <TextField
                  ariaLabel="Workspace name"
                  placeholder="Enter workspace name..."
                  value={workspaceName}
                  onChange={setWorkspaceName}
                />
                <Switch
                  label="Enable optical refraction"
                  checked={refractionEnabled}
                  onCheckedChange={setRefractionEnabled}
                />
                <Slider
                  ariaLabel="Preview intensity"
                  value={progressValue}
                  onChange={setProgressValue}
                />
                <Stack direction="horizontal" gap="3" align="center" wrap>
                  <Badge count={8} />
                  <Chip label="Design Tokens" />
                  <Chip label={effectiveControls.material} />
                  <Chip label="Accent Highlight" tone="accent" />
                  <Avatar name="Ada Lovelace" />
                </Stack>
                <ProgressBar value={progressValue} />
                <ProgressRing value={refractionEnabled ? progressValue : 25} />
              </Stack>
            </Card>

            <Card header="Feedback & Navigation Preview">
              <Stack gap="4">
                <Alert
                  title="Live Configuration Active"
                  description="All semantic ramps, contrast guards, and motion springs update immediately."
                />
                <Tabs
                  items={[
                    {
                      value: "summary",
                      label: "Summary",
                      content: "Uniform surface physics across web and React Native.",
                    },
                    {
                      value: "optics",
                      label: "Optics",
                      content: `Material: ${effectiveControls.material} | Blur: ${effectiveControls.translucencyBlur}px | Specular: ${effectiveControls.specularIntensity}`,
                    },
                  ]}
                />
              </Stack>
            </Card>
          </Grid>

          <Divider />

          <Card header="Generated voloux.config.json">
            <CodeBlock code={JSON.stringify(config, undefined, 2)} language="json" />
          </Card>
        </Stack>
      </ConfigPlaygroundBackdrop>
    </VolouxProvider>
  );
}

function AllSixteenPresetsComparisonView(): ReactElement {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  return (
    <Grid minColumnWidth={300} gap="5">
      {validPresets.map((preset) => {
        const presetConfig = {
          $schema: defaultStorybookConfig.$schema,
          version: "1.0" as const,
          preset,
          palette: defaultStorybookConfig.palette,
          typography: defaultStorybookConfig.typography,
          typographyScale: {
            fontFamily: defaultStorybookConfig.typographyScale?.fontFamily,
            tabularNumerals: true,
            opticalSizing: true,
          },
          geometry: defaultStorybookConfig.geometry,
          color: {
            scheme,
            ...(defaultStorybookConfig.color?.semantic !== undefined
              ? { semantic: defaultStorybookConfig.color.semantic }
              : {}),
            preserveBrandSeed: true,
          },
        };
        const resolved = ConfigController.resolve(presetConfig);
        const usesTranslucentBackdrop = preset === "liquid-glass" || preset === "frosted-acrylic";
        const footerSummary = `${resolved.surface.material} · ${resolved.surface.border.style} · ${resolved.surface.elevation.model}`;

        return (
          <VolouxProvider key={preset} config={presetConfig}>
            <div
              style={{
                padding: 16,
                borderRadius: 16,
                border: "1px solid var(--vx-border-subtle)",
                color: "var(--vx-fg)",
                ...(usesTranslucentBackdrop
                  ? {
                      backgroundImage: isDark
                        ? ambientMeshBackground.dark
                        : ambientMeshBackground.light,
                    }
                  : { backgroundColor: "var(--vx-canvas)" }),
                display: "flex",
                flexDirection: "column",
                gap: 12,
                boxSizing: "border-box",
              }}
            >
              <Card
                header={
                  <Stack direction="horizontal" justify="between" align="center" gap="2">
                    <Heading level={4}>{preset}</Heading>
                    <Chip label="v2.4.0" />
                  </Stack>
                }
              >
                <Stack gap="3">
                  <Text size="xs" muted>
                    Release candidate · Staging · 2m ago
                  </Text>
                  <Stack direction="horizontal" gap="2" align="center" wrap>
                    <Button emphasis="solid" size="sm">
                      Deploy
                    </Button>
                    <Button emphasis="soft" size="sm">
                      Inspect
                    </Button>
                    <Badge count={4} />
                    <Switch ariaLabel={`${preset} auto-sync`} defaultChecked size="sm" />
                  </Stack>
                  <TextField
                    ariaLabel={`${preset} notification recipient`}
                    placeholder="release@voloux.dev"
                  />
                  <ProgressBar value={68} ariaLabel={`${preset} rollout progress`} />
                </Stack>
              </Card>
              <Text size="xs" muted>
                {footerSummary}
              </Text>
            </div>
          </VolouxProvider>
        );
      })}
    </Grid>
  );
}

function ConcentricGeometryShowcaseView(): ReactElement {
  return (
    <Grid minColumnWidth={260} gap="5">
      <VolouxProvider
        config={{
          geometry: { spacingUnit: 4, radiusBase: 16 },
          geometryScale: { concentricRadius: true, density: "comfortable" },
        }}
      >
        <Surface padding="5" tier="raised">
          <Stack gap="3">
            <Heading level={4}>Concentric Radius Enabled</Heading>
            <Card header="Nested Card">
              <Stack gap="3">
                <Text>Inner corners automatically derive from outer radius minus padding.</Text>
                <Stack direction="horizontal" gap="2" wrap>
                  <Button emphasis="solid">Nested Action</Button>
                  <Chip label="Concentric" />
                </Stack>
              </Stack>
            </Card>
          </Stack>
        </Surface>
      </VolouxProvider>

      <VolouxProvider
        config={{
          geometry: { spacingUnit: 4, radiusBase: 16 },
          geometryScale: { concentricRadius: false, density: "compact" },
        }}
      >
        <Surface padding="5" tier="raised">
          <Stack gap="3">
            <Heading level={4}>Fixed Radius + Compact Density</Heading>
            <Card header="Nested Card">
              <Stack gap="3">
                <Text>All surfaces keep the configured base radius with compact spacing.</Text>
                <Stack direction="horizontal" gap="2" wrap>
                  <Button emphasis="solid">Compact Action</Button>
                  <Chip label="Compact" />
                </Stack>
              </Stack>
            </Card>
          </Stack>
        </Surface>
      </VolouxProvider>
    </Grid>
  );
}

const meta = {
  title: "Design Labs/Configuration Playground",
  component: ConfigPlaygroundPreview,
  args: defaultFlatConfigControls,
  argTypes: volouxConfigArgTypes,
} satisfies Meta<typeof ConfigPlaygroundPreview>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AllConfigInputs: Story = {};

export const AllSixteenPresetsComparison: Story = {
  render: () => <AllSixteenPresetsComparisonView />,
};

export const ConcentricGeometryShowcase: Story = {
  render: () => <ConcentricGeometryShowcaseView />,
};
