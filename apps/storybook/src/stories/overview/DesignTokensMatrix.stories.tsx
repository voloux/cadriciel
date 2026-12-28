import { useMemo, useState } from "react";

import {
  Badge,
  Button,
  Card,
  Chip,
  CodeBlock,
  CopyButton,
  Grid,
  Heading,
  SegmentedControl,
  Stack,
  StatCard,
  Surface,
  Tabs,
  Text,
} from "@voloux/ui";
import { ConfigController } from "@voloux/ui/config";
import { useColorScheme, useVolouxConfig } from "@voloux/ui/surface";
import {
  ColorSpaceController,
  ContrastAuditController,
  NativeTokenModuleView,
  TailwindThemeCssView,
  TokenCompilerController,
  WebCssView,
} from "@voloux/ui/tokens";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

import type { SemanticTone, TonalRamp } from "@voloux/ui/tokens";

const SEMANTIC_TONES: readonly SemanticTone[] = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
];

const RAMP_STEPS: ReadonlyArray<{
  readonly key: Exclude<keyof TonalRamp, "onSolid">;
  readonly stepNumber: number;
  readonly role: string;
}> = [
  { key: "step1", stepNumber: 1, role: "App canvas tint" },
  { key: "step2", stepNumber: 2, role: "Subtle surface" },
  { key: "step3", stepNumber: 3, role: "UI element fill" },
  { key: "step4", stepNumber: 4, role: "Hovered UI fill" },
  { key: "step5", stepNumber: 5, role: "Active / pressed fill" },
  { key: "step6", stepNumber: 6, role: "Subtle border" },
  { key: "step7", stepNumber: 7, role: "Interactive border" },
  { key: "step8", stepNumber: 8, role: "Strong border / focus" },
  { key: "step9", stepNumber: 9, role: "Solid background" },
  { key: "step10", stepNumber: 10, role: "Hovered solid" },
  { key: "step11", stepNumber: 11, role: "Low-contrast text" },
  { key: "step12", stepNumber: 12, role: "High-contrast text" },
];

type ContrastTier = "standard" | "high" | "apca-strict";
type SchemeView = "light" | "dark";

interface SelectedSwatch {
  readonly tone: SemanticTone;
  readonly stepKey: Exclude<keyof TonalRamp, "onSolid">;
  readonly stepNumber: number;
  readonly role: string;
}

function DesignTokensMatrixView(): ReactElement {
  const activeConfig = useVolouxConfig();
  const activeScheme = useColorScheme();

  const [schemeOverride, setSchemeOverride] = useState<
    { readonly base: SchemeView; readonly value: SchemeView } | undefined
  >(undefined);
  const [contrastOverride, setContrastOverride] = useState<
    { readonly base: ContrastTier; readonly value: ContrastTier } | undefined
  >(undefined);
  const schemeView: SchemeView =
    schemeOverride?.base === activeScheme ? schemeOverride.value : activeScheme;
  const contrastTier: ContrastTier =
    contrastOverride?.base === activeConfig.color.contrast
      ? contrastOverride.value
      : activeConfig.color.contrast;
  const [matrixSchemeFilter, setMatrixSchemeFilter] = useState<"all" | "light" | "dark">("all");
  const [selectedSwatch, setSelectedSwatch] = useState<SelectedSwatch>({
    tone: "brand",
    stepKey: "step9",
    stepNumber: 9,
    role: "Solid background",
  });

  const compiled = useMemo(() => {
    const resolved = ConfigController.resolve({
      ...activeConfig,
      color: { ...activeConfig.color, contrast: contrastTier },
    });
    return TokenCompilerController.compile(resolved);
  }, [activeConfig, contrastTier]);

  const schemeTokens = schemeView === "dark" ? compiled.dark : compiled.light;

  const auditEntries = useMemo(() => ContrastAuditController.audit(compiled), [compiled]);
  const filteredAudit = useMemo(() => {
    if (matrixSchemeFilter === "all") {
      return auditEntries;
    }
    return auditEntries.filter((entry) => entry.scheme === matrixSchemeFilter);
  }, [auditEntries, matrixSchemeFilter]);

  const passedCount = useMemo(
    () => auditEntries.filter((entry) => entry.passed).length,
    [auditEntries],
  );

  const tierSummary = useMemo(() => {
    const tiers: readonly ContrastTier[] = ["standard", "high", "apca-strict"];
    return tiers.map((tier) => {
      const tokensForTier = TokenCompilerController.compile(
        ConfigController.resolve({
          ...activeConfig,
          color: { ...activeConfig.color, contrast: tier },
        }),
      );
      const entries = ContrastAuditController.audit(tokensForTier);
      const lightEntries = entries.filter((item) => item.scheme === "light");
      const darkEntries = entries.filter((item) => item.scheme === "dark");
      return {
        tier,
        lightPassed: lightEntries.filter((item) => item.passed).length,
        lightTotal: lightEntries.length,
        darkPassed: darkEntries.filter((item) => item.passed).length,
        darkTotal: darkEntries.length,
      };
    });
  }, [activeConfig]);

  const selectedHex = schemeTokens.ramps[selectedSwatch.tone][selectedSwatch.stepKey];
  const selectedOnSolid = schemeTokens.ramps[selectedSwatch.tone].onSolid;
  const selectedOklch = useMemo(
    () => ColorSpaceController.parseToOklch(selectedHex),
    [selectedHex],
  );
  const selectedCssVar = `--vx-${selectedSwatch.tone}-${selectedSwatch.stepNumber}`;

  const webCss = useMemo(() => WebCssView.render(compiled), [compiled]);
  const tailwindCss = useMemo(() => TailwindThemeCssView.render(compiled), [compiled]);
  const nativeModule = useMemo(() => NativeTokenModuleView.render(compiled), [compiled]);

  return (
    <Stack gap="6">
      <Surface padding="6" tier="raised">
        <Stack gap="4">
          <Heading level={2}>Design Tokens &amp; Contrast Matrix</Heading>
          <Text>
            Explore all 8 × 12 perceptually uniform OKLCH tonal ramps, inspect WCAG 2.2 and APCA Lc
            contrast ratios across Light and Dark schemes and contrast tiers, and export compiled
            tokens for Web CSS, Tailwind v4 @theme, and React Native.
          </Text>
          <Stack direction="horizontal" gap="4" align="center" wrap>
            <SegmentedControl
              ariaLabel="Ramp color scheme"
              value={schemeView}
              onChange={(val) => {
                setSchemeOverride({ base: activeScheme, value: val });
              }}
              options={[
                { value: "light", label: "Light Ramp" },
                { value: "dark", label: "Dark Ramp" },
              ]}
            />
            <SegmentedControl
              ariaLabel="Contrast enforcement tier"
              value={contrastTier}
              onChange={(val) => {
                setContrastOverride({ base: activeConfig.color.contrast, value: val });
              }}
              options={[
                { value: "standard", label: "Standard" },
                { value: "high", label: "High Contrast" },
                { value: "apca-strict", label: "APCA Strict" },
              ]}
            />
            <Chip label={`Preset: ${activeConfig.preset}`} tone="brand" />
            <Badge
              count={passedCount}
              tone={passedCount === auditEntries.length ? "success" : "danger"}
            />
          </Stack>
        </Stack>
      </Surface>

      <Grid minColumnWidth={240} gap="4">
        {tierSummary.map((row) => (
          <StatCard
            key={row.tier}
            label={`Tier: ${row.tier}`}
            value={`${row.lightPassed + row.darkPassed}/${row.lightTotal + row.darkTotal}`}
            delta={`Light ${row.lightPassed}/${row.lightTotal} · Dark ${row.darkPassed}/${row.darkTotal}`}
          />
        ))}
      </Grid>

      <Card header={`8 × 12 OKLCH Tonal Ramp Explorer (${schemeView} scheme)`}>
        <Stack gap="4">
          <div style={{ overflowX: "auto" }}>
            <div style={{ minWidth: 680, display: "flex", flexDirection: "column", gap: 6 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "92px repeat(12, 1fr) 72px",
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--vx-fg-muted)",
                }}
              >
                <span>Tone</span>
                {RAMP_STEPS.map((step) => (
                  <span key={step.key} style={{ textAlign: "center" }}>
                    {step.stepNumber}
                  </span>
                ))}
                <span style={{ textAlign: "center" }}>onSolid</span>
              </div>

              {SEMANTIC_TONES.map((tone) => {
                const ramp = schemeTokens.ramps[tone];
                return (
                  <div
                    key={tone}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "92px repeat(12, 1fr) 72px",
                      gap: 4,
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        textTransform: "capitalize",
                        color: "var(--vx-fg)",
                      }}
                    >
                      {tone}
                    </span>
                    {RAMP_STEPS.map((step) => {
                      const hex = ramp[step.key];
                      const isSelected =
                        selectedSwatch.tone === tone && selectedSwatch.stepKey === step.key;
                      return (
                        <button
                          key={step.key}
                          type="button"
                          aria-label={`${tone} step ${step.stepNumber} ${hex}`}
                          aria-pressed={isSelected}
                          data-vx-focus-ring="outside"
                          onClick={() => {
                            setSelectedSwatch({
                              tone,
                              stepKey: step.key,
                              stepNumber: step.stepNumber,
                              role: step.role,
                            });
                          }}
                          style={{
                            height: 32,
                            borderRadius: 6,
                            backgroundColor: hex,
                            border: isSelected
                              ? "2px solid var(--vx-focus-ring)"
                              : "1px solid var(--vx-border-subtle)",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        />
                      );
                    })}
                    <div
                      style={{
                        height: 32,
                        borderRadius: 6,
                        backgroundColor: ramp.step9,
                        color: ramp.onSolid,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontWeight: 700,
                        border: "1px solid var(--vx-border-subtle)",
                      }}
                      title={`${tone} onSolid: ${ramp.onSolid}`}
                    >
                      Aa
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Surface padding="4" tier="recessed">
            <Stack direction="horizontal" gap="4" align="center" wrap>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 10,
                  backgroundColor: selectedHex,
                  border: "1px solid var(--vx-border-strong)",
                  flexShrink: 0,
                }}
              />
              <Stack gap="1">
                <Heading level={4}>
                  {selectedCssVar} ({selectedSwatch.role})
                </Heading>
                <Text size="sm" muted>
                  Hex: {selectedHex} · OKLCH: L {selectedOklch.l.toFixed(3)} / C{" "}
                  {selectedOklch.c.toFixed(3)} / H {selectedOklch.h.toFixed(1)}° · onSolid:{" "}
                  {selectedOnSolid}
                </Text>
              </Stack>
              <CopyButton value={selectedHex} />
              <CopyButton value={`var(${selectedCssVar})`} />
            </Stack>
          </Surface>
        </Stack>
      </Card>

      <Card header={`WCAG 2.2 & APCA Lc Contrast Matrix (${contrastTier})`}>
        <Stack gap="4">
          <Stack direction="horizontal" gap="2" align="center" wrap>
            {(["all", "light", "dark"] as const).map((filterOption) => (
              <Button
                key={filterOption}
                size="sm"
                emphasis={matrixSchemeFilter === filterOption ? "solid" : "soft"}
                onPress={() => {
                  setMatrixSchemeFilter(filterOption);
                }}
              >
                {filterOption === "all"
                  ? `All (${auditEntries.length})`
                  : `${filterOption.toUpperCase()} (${auditEntries.filter((entry) => entry.scheme === filterOption).length})`}
              </Button>
            ))}
          </Stack>

          <div
            style={{
              overflowX: "auto",
              border: "1px solid var(--vx-border-subtle)",
              borderRadius: 10,
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ backgroundColor: "var(--vx-neutral-2)", textAlign: "left" }}>
                  <th scope="col" style={{ padding: "8px 10px" }}>
                    Scheme
                  </th>
                  <th scope="col" style={{ padding: "8px 10px" }}>
                    Semantic Pair
                  </th>
                  <th scope="col" style={{ padding: "8px 10px" }}>
                    Sample
                  </th>
                  <th scope="col" style={{ padding: "8px 10px" }}>
                    WCAG 2.2
                  </th>
                  <th scope="col" style={{ padding: "8px 10px" }}>
                    APCA Lc
                  </th>
                  <th scope="col" style={{ padding: "8px 10px" }}>
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredAudit.map((entry) => (
                  <tr
                    key={`${entry.scheme}-${entry.pair}`}
                    style={{ borderTop: "1px solid var(--vx-border-subtle)" }}
                  >
                    <td style={{ padding: "8px 10px", textTransform: "capitalize" }}>
                      {entry.scheme}
                    </td>
                    <td style={{ padding: "8px 10px", fontFamily: "var(--vx-font-mono)" }}>
                      {entry.pair}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "2px 8px",
                          borderRadius: 6,
                          backgroundColor: entry.background,
                          color: entry.foreground,
                          border: "1px solid var(--vx-border-subtle)",
                          fontWeight: 600,
                          fontSize: 12,
                        }}
                      >
                        Aa
                      </span>
                    </td>
                    <td style={{ padding: "8px 10px", fontVariantNumeric: "tabular-nums" }}>
                      {entry.wcagRatio.toFixed(2)}:1
                    </td>
                    <td style={{ padding: "8px 10px", fontVariantNumeric: "tabular-nums" }}>
                      Lc {entry.apcaLc.toFixed(1)}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      <Chip
                        label={entry.passed ? "Pass" : "Fail"}
                        tone={entry.passed ? "success" : "danger"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Stack>
      </Card>

      <Card header="Multi-Target Token Emitters">
        <Tabs
          items={[
            {
              value: "web-css",
              label: "emitWebCss (CSS Variables)",
              content: (
                <Stack gap="3">
                  <Stack direction="horizontal" gap="2" align="center">
                    <Text size="sm" muted>
                      Compiled CSS custom properties for light, dark, typography, radii, and surface
                      recipes.
                    </Text>
                    <CopyButton value={webCss} />
                  </Stack>
                  <CodeBlock code={webCss} language="css" />
                </Stack>
              ),
            },
            {
              value: "tailwind",
              label: "emitTailwindThemeCss (@theme)",
              content: (
                <Stack gap="3">
                  <Stack direction="horizontal" gap="2" align="center">
                    <Text size="sm" muted>
                      Tailwind CSS v4 @theme bridge bound to Voloux CSS custom properties.
                    </Text>
                    <CopyButton value={tailwindCss} />
                  </Stack>
                  <CodeBlock code={tailwindCss} language="css" />
                </Stack>
              ),
            },
            {
              value: "native",
              label: "emitNativeTokenModule (React Native)",
              content: (
                <Stack gap="3">
                  <Stack direction="horizontal" gap="2" align="center">
                    <Text size="sm" muted>
                      Frozen TypeScript token object for React Native StyleSheet and Reanimated.
                    </Text>
                    <CopyButton value={nativeModule} />
                  </Stack>
                  <CodeBlock code={nativeModule} language="ts" />
                </Stack>
              ),
            },
          ]}
        />
      </Card>
    </Stack>
  );
}

const meta = {
  title: "Design Labs/Design Tokens & Contrast Matrix",
  component: DesignTokensMatrixView,
  parameters: {
    docs: {
      description: {
        component:
          "Interactive 8×12 OKLCH tonal ramp explorer, WCAG 2.2 + APCA Lc contrast audit matrix across Light/Dark × Standard/High/APCA-Strict, and multi-target token emitters.",
      },
    },
  },
} satisfies Meta<typeof DesignTokensMatrixView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TokenMatrixExplorer: Story = {};
