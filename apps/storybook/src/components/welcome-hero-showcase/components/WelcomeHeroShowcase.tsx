import { useMemo } from "react";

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
import { useMvcController } from "@voloux/ui/core";

import { ambientMeshBackground } from "../../../constants/ambient_mesh_background.js";
import { welcomeShowcasePresets } from "../../../constants/welcome_showcase_presets.js";
import { welcomeDesignLabs } from "../constants/welcome_design_labs.js";
import { welcomeDomainDirectory } from "../constants/welcome_domain_directory.js";
import { welcomePackageManagerOptions } from "../constants/welcome_package_manager_options.js";
import { welcomeReactUsageSnippet } from "../constants/welcome_react_usage_snippet.js";
import { welcomeShellConfig } from "../constants/welcome_shell_config.js";
import { WelcomeHeroShowcaseController } from "../controllers/welcome_hero_showcase_controller.js";

import type { ReactElement } from "react";

import type { WelcomeHeroShowcaseState } from "../types/welcome_hero_showcase_state.js";

export function WelcomeHeroShowcase(): ReactElement {
  const [state, controller] = useMvcController<
    WelcomeHeroShowcaseState,
    WelcomeHeroShowcaseController
  >(() => new WelcomeHeroShowcaseController());

  const activeCard = controller.getActiveCard();
  const effectiveConfig = controller.getEffectiveConfig();
  const serializedConfig = controller.getSerializedConfig();
  const installSnippet = controller.getInstallSnippet();
  const useAmbientBackdrop = controller.usesAmbientBackdrop();

  const schemeOptions = useMemo(
    () =>
      [
        { value: "light", label: "Light", icon: <Icon name="sun" size="xs" /> },
        { value: "dark", label: "Dark", icon: <Icon name="moon" size="xs" /> },
      ] as const,
    [],
  );

  const previewTabs = useMemo(
    () => [
      {
        value: "workspace",
        label: "Controls",
        content: (
          <Stack direction="vertical" gap="3" style={{ paddingTop: 12 }}>
            <TextField
              label="Workspace Config"
              value={state.workspaceName}
              onChange={(nextValue) => {
                controller.setWorkspaceName(nextValue);
              }}
              placeholder="voloux-production"
              size="sm"
            />
            <Switch
              label="Concentric nested radii"
              checked={state.concentricEnabled}
              onCheckedChange={(checked) => {
                controller.setConcentricEnabled(checked);
              }}
              size="sm"
            />
            <Checkbox
              label="Enforce APCA + WCAG contrast guard"
              checked={state.apcaGuardEnabled}
              onCheckedChange={(checked) => {
                controller.setApcaGuardEnabled(checked);
              }}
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
                value={state.apcaGuardEnabled ? "100%" : "94%"}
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
                <ProgressRing value={state.releaseScore} size={56} showLabel tone="brand" />
              </Stack>
            </Surface>
          </Stack>
        ),
      },
    ],
    [
      activeCard.label,
      controller,
      effectiveConfig.geometry.radiusBase,
      effectiveConfig.preset,
      state.apcaGuardEnabled,
      state.concentricEnabled,
      state.releaseScore,
      state.workspaceName,
    ],
  );

  return (
    <VolouxProvider config={welcomeShellConfig}>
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
                        controller.navigateToStory("design-labs-product-showcases");
                      }}
                    >
                      Explore Product Showcases
                    </Button>
                    <Button
                      emphasis="soft"
                      tone="brand"
                      leadingIcon={<Icon name="sliders" size="xs" />}
                      onPress={() => {
                        controller.navigateToStory(
                          "design-labs-configuration-playground--all-config-inputs",
                        );
                      }}
                    >
                      Open Config Playground
                    </Button>
                    <Button
                      emphasis="outline"
                      onPress={() => {
                        controller.navigateToStory(
                          "design-labs-all-126-components-gallery--complete-catalog",
                        );
                      }}
                    >
                      All 126 Components
                    </Button>
                    <Button
                      emphasis="ghost"
                      onPress={() => {
                        controller.navigateToStory(
                          "design-labs-brand-fidelity-benchmark--all-sixteen-brands",
                        );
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
                          ? ambientMeshBackground[state.previewScheme]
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
                                  {activeCard.label} ·{" "}
                                  {state.previewScheme === "dark" ? "Dark" : "Light"} ·{" "}
                                  {effectiveConfig.preset}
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
                                  controller.advanceAuditScore();
                                }}
                              >
                                Run Audit ({state.releaseScore}%)
                              </Button>
                              <Button
                                size="sm"
                                emphasis="soft"
                                onPress={() => {
                                  controller.resetPreviewControls();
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
                          value={state.activePreviewTab}
                          onChange={(nextTab) => {
                            controller.setActivePreviewTab(nextTab);
                          }}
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
                      options={schemeOptions}
                      value={state.previewScheme}
                      onChange={(value) => {
                        controller.handleSchemeChange(value);
                      }}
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
                          controller.selectPreset(card);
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
                        options={welcomePackageManagerOptions}
                        value={state.packageManager}
                        onChange={(value) => {
                          controller.handlePackageManagerChange(value);
                        }}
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
                      code={welcomeReactUsageSnippet}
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
                    controller.navigateToStory(
                      "design-labs-all-126-components-gallery--complete-catalog",
                    );
                  }}
                >
                  Browse Full Gallery
                </Button>
              </Stack>

              <Grid minColumnWidth={280} gap="4">
                {welcomeDomainDirectory.map((domain) => (
                  <Card
                    key={domain.name}
                    interactive
                    onPress={() => {
                      controller.navigateToStory(domain.storyId);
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
                {welcomeDesignLabs.map((lab) => (
                  <Card
                    key={lab.title}
                    interactive
                    onPress={() => {
                      controller.navigateToStory(lab.storyId);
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
