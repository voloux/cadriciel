import { useMemo, useState } from "react";

import {
  Accordion,
  AvatarGroup,
  Button,
  Card,
  Checkbox,
  Chip,
  CodeBlock,
  Grid,
  Heading,
  Modal,
  ProgressRing,
  SegmentedControl,
  Slider,
  Stack,
  StatCard,
  Surface,
  Switch,
  Tabs,
  Text,
  TextField,
} from "@voloux/ui";
import { ConfigController } from "@voloux/ui/config";
import { SpringSolverController } from "@voloux/ui/motion";
import { useVolouxConfig } from "@voloux/ui/surface";

import { defaultStorybookConfig } from "../../constants/default_storybook_config.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

type MotionProfileName = "snappy" | "fluid" | "playful" | "calm" | "instant";
type SpringTier = "micro" | "standard" | "expressive";

const MOTION_PROFILES: readonly MotionProfileName[] = [
  "snappy",
  "fluid",
  "playful",
  "calm",
  "instant",
];

const PROFILE_DESCRIPTIONS: Readonly<Record<MotionProfileName, string>> = {
  snappy: "High-stiffness critically damped response for dense productivity UIs.",
  fluid: "Balanced natural spring physics for general application interactions.",
  playful: "Lower damping with gentle overshoot for expressive tactile feedback.",
  calm: "Measured, unhurried deceleration suited for editorial and spatial surfaces.",
  instant: "Zero-duration transitions for maximum speed or reduced-motion accessibility.",
};

function buildCurvePath(keyframes: readonly number[], width: number, height: number): string {
  const padX = 24;
  const padTop = 24;
  const padBottom = 24;
  const plotWidth = width - padX * 2;
  const plotHeight = height - padTop - padBottom;
  const maxVal = Math.max(1.25, ...keyframes);
  const minVal = Math.min(-0.1, ...keyframes);
  const range = Math.max(0.01, maxVal - minVal);

  return keyframes
    .map((val, idx) => {
      const x = padX + (idx / Math.max(1, keyframes.length - 1)) * plotWidth;
      const y = padTop + ((maxVal - val) / range) * plotHeight;
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function MotionPhysicsLabView(): ReactElement {
  const activeConfig = useVolouxConfig();
  const activeMotion = activeConfig.motion;
  const activeProfile = activeMotion.profile;
  const durationScale = activeMotion.durationScale;

  const [tier, setTier] = useState<SpringTier>("standard");
  const baseSpring = activeMotion.springs[tier];
  const baseSpringKey = `${activeProfile}|${tier}|${baseSpring.stiffness}|${baseSpring.damping}|${baseSpring.mass}`;

  const [springOverride, setSpringOverride] = useState<
    | {
        readonly baseKey: string;
        readonly stiffness: number;
        readonly damping: number;
        readonly mass: number;
      }
    | undefined
  >(undefined);

  const stiffness =
    springOverride?.baseKey === baseSpringKey ? springOverride.stiffness : baseSpring.stiffness;
  const damping =
    springOverride?.baseKey === baseSpringKey ? springOverride.damping : baseSpring.damping;
  const mass = springOverride?.baseKey === baseSpringKey ? springOverride.mass : baseSpring.mass;

  const [raceRun, setRaceRun] = useState(false);
  const [reducedMotionSim, setReducedMotionSim] = useState(false);
  const [padPressed, setPadPressed] = useState(false);
  const [pressCount, setPressCount] = useState(0);
  const [ringProgress, setRingProgress] = useState(64);
  const [rollingRevenue, setRollingRevenue] = useState(4820);
  const [checkedDraw, setCheckedDraw] = useState(true);
  const [shakeInvalid, setShakeInvalid] = useState(false);
  const [elasticOn, setElasticOn] = useState(true);
  const [presenceModalOpen, setPresenceModalOpen] = useState(false);
  const [segmentChoice, setSegmentChoice] = useState("spring");

  const customSpring = useMemo(() => ({ stiffness, damping, mass }), [stiffness, damping, mass]);

  const customKeyframes = useMemo(
    () => SpringSolverController.computeSpringKeyframes(customSpring, 48),
    [customSpring],
  );

  const customDuration = useMemo(() => {
    if (activeProfile === "instant" && springOverride?.baseKey !== baseSpringKey) {
      return 0;
    }
    return Math.round(SpringSolverController.computeSpringDuration(customSpring) * durationScale);
  }, [activeProfile, baseSpringKey, customSpring, durationScale, springOverride?.baseKey]);

  const peakOvershoot = useMemo(() => {
    const maxVal = Math.max(...customKeyframes.keyframes);
    return Math.max(0, (maxVal - 1) * 100);
  }, [customKeyframes.keyframes]);

  const dampingRatio = useMemo(
    () => damping / (2 * Math.sqrt(stiffness * mass)),
    [damping, stiffness, mass],
  );

  const profileSpecs = useMemo(
    () =>
      MOTION_PROFILES.map((profile) => {
        const resolved = ConfigController.resolve({
          ...defaultStorybookConfig,
          motion: { profile },
        });
        const springConfig = resolved.motion.springs[tier];
        const result =
          profile === "instant"
            ? { keyframes: [0, 1], durationMs: 0, cssLinear: "linear(0, 1)" }
            : SpringSolverController.computeSpringKeyframes(springConfig, 32);
        return {
          profile,
          springConfig,
          durationMs: reducedMotionSim ? 0 : result.durationMs,
          cssLinear: reducedMotionSim ? "linear(0, 1)" : result.cssLinear,
          keyframes: result.keyframes,
        };
      }),
    [tier, reducedMotionSim],
  );

  const svgWidth = 640;
  const svgHeight = 220;
  const curvePath = useMemo(
    () => buildCurvePath(customKeyframes.keyframes, svgWidth, svgHeight),
    [customKeyframes.keyframes],
  );

  const targetLineY = useMemo(() => {
    const maxVal = Math.max(1.25, ...customKeyframes.keyframes);
    const minVal = Math.min(-0.1, ...customKeyframes.keyframes);
    const range = Math.max(0.01, maxVal - minVal);
    return 24 + ((maxVal - 1) / range) * (svgHeight - 48);
  }, [customKeyframes.keyframes]);

  return (
    <Stack gap="6">
      <Surface padding="6" tier="raised">
        <Stack gap="4">
          <Heading level={2}>Motion Physics Lab</Heading>
          <Text>
            Inspect RK4 spring physics computed by @voloux/ui/motion, tune stiffness, damping, and
            mass in real time, race all five built-in motion profiles side by side, and verify
            reduced motion behavior.
          </Text>
          <Stack direction="horizontal" gap="4" align="center" wrap>
            <Switch
              label="Simulate prefers-reduced-motion"
              checked={reducedMotionSim}
              onCheckedChange={setReducedMotionSim}
            />
            <Chip label={`Active Profile: ${activeProfile}`} tone="brand" />
            <Chip label={`Duration Scale: ${durationScale.toFixed(2)}×`} tone="neutral" />
            <Chip
              label={reducedMotionSim ? "Reduced Motion: Active" : "Full Spring Physics"}
              tone={reducedMotionSim ? "warning" : "success"}
            />
          </Stack>
        </Stack>
      </Surface>

      <Grid minColumnWidth={200} gap="4">
        <StatCard
          label="Settling Duration"
          value={reducedMotionSim ? "0 ms" : `${customDuration} ms`}
          delta="computeSpringDuration"
        />
        <StatCard
          label="Peak Overshoot"
          value={`${peakOvershoot.toFixed(1)}%`}
          delta={peakOvershoot > 0.5 ? "Underdamped" : "Critically damped"}
        />
        <StatCard
          label="Damping Ratio (ζ)"
          value={dampingRatio.toFixed(2)}
          delta={dampingRatio < 1 ? "Oscillatory" : "Non-oscillatory"}
        />
        <StatCard
          label="Keyframes Emitted"
          value={`${customKeyframes.keyframes.length}`}
          delta="CSS linear()"
        />
      </Grid>

      <Grid minColumnWidth={280} gap="5">
        <Card header="Interactive Spring Curve Plotter">
          <Stack gap="4">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              role="img"
              aria-label={`Spring displacement curve: stiffness ${stiffness}, damping ${damping}, mass ${mass}`}
              style={{
                width: "100%",
                height: 220,
                borderRadius: 10,
                backgroundColor: "var(--vx-neutral-2)",
                border: "1px solid var(--vx-border-subtle)",
              }}
            >
              <line
                x1={24}
                x2={svgWidth - 24}
                y1={targetLineY}
                y2={targetLineY}
                stroke="var(--vx-border-strong)"
                strokeDasharray="6 4"
                strokeWidth={1.5}
              />
              <text
                x={svgWidth - 28}
                y={targetLineY - 6}
                textAnchor="end"
                fill="var(--vx-fg-muted)"
                fontSize={11}
                fontFamily="var(--vx-font-mono)"
              >
                target = 1.0
              </text>
              <path
                d={curvePath}
                fill="none"
                stroke="var(--vx-brand-9)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <Stack gap="3">
              <Stack gap="1">
                <Text size="sm" weight="medium">
                  Stiffness: {stiffness}
                </Text>
                <Slider
                  ariaLabel="Spring stiffness"
                  min={80}
                  max={800}
                  step={10}
                  value={stiffness}
                  onChange={(nextVal) => {
                    setSpringOverride({
                      baseKey: baseSpringKey,
                      stiffness: nextVal,
                      damping,
                      mass,
                    });
                  }}
                />
              </Stack>
              <Stack gap="1">
                <Text size="sm" weight="medium">
                  Damping: {damping}
                </Text>
                <Slider
                  ariaLabel="Spring damping"
                  min={6}
                  max={70}
                  step={1}
                  value={damping}
                  onChange={(nextVal) => {
                    setSpringOverride({
                      baseKey: baseSpringKey,
                      stiffness,
                      damping: nextVal,
                      mass,
                    });
                  }}
                />
              </Stack>
              <Stack gap="1">
                <Text size="sm" weight="medium">
                  Mass: {mass.toFixed(1)}
                </Text>
                <Slider
                  ariaLabel="Spring mass"
                  min={0.3}
                  max={3}
                  step={0.1}
                  value={mass}
                  onChange={(nextVal) => {
                    setSpringOverride({
                      baseKey: baseSpringKey,
                      stiffness,
                      damping,
                      mass: nextVal,
                    });
                  }}
                />
              </Stack>
            </Stack>
          </Stack>
        </Card>

        <Card header="Tactile Press Pad & Generated CSS">
          <Stack gap="4">
            <button
              type="button"
              aria-label="Tactile spring press pad"
              data-vx-focus-ring="outside"
              onPointerDown={() => {
                setPadPressed(true);
                setPressCount((count) => count + 1);
              }}
              onPointerUp={() => {
                setPadPressed(false);
              }}
              onPointerLeave={() => {
                setPadPressed(false);
              }}
              onKeyDown={(event) => {
                if (event.key === " " || event.key === "Enter") {
                  setPadPressed(true);
                }
              }}
              onKeyUp={(event) => {
                if (event.key === " " || event.key === "Enter") {
                  setPadPressed(false);
                  setPressCount((count) => count + 1);
                }
              }}
              style={{
                width: "100%",
                minHeight: 140,
                borderRadius: 16,
                border: "1px solid var(--vx-brand-7)",
                backgroundColor: padPressed ? "var(--vx-brand-4)" : "var(--vx-brand-3)",
                color: "var(--vx-brand-11)",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                fontWeight: 600,
                fontSize: 15,
                transform: padPressed ? "scale(0.95)" : "scale(1)",
                transition: reducedMotionSim
                  ? "none"
                  : `transform ${customDuration}ms ${customKeyframes.cssLinear}`,
              }}
            >
              <span>{padPressed ? "Pressed (scale 0.95)" : "Press & Hold Tactile Pad"}</span>
              <span style={{ fontSize: 12, fontWeight: 400 }}>
                Activations: {pressCount} · Duration: {reducedMotionSim ? 0 : customDuration}ms
              </span>
            </button>

            <CodeBlock
              language="css"
              code={`transition: transform ${reducedMotionSim ? 0 : customDuration}ms ${reducedMotionSim ? "linear" : customKeyframes.cssLinear};`}
            />
          </Stack>
        </Card>
      </Grid>

      <Card header="5-Profile Side-by-Side Spring Race">
        <Stack gap="4">
          <Stack direction="horizontal" gap="3" align="center" wrap>
            <Button
              emphasis="solid"
              onPress={() => {
                setRaceRun((prev) => !prev);
              }}
            >
              {raceRun ? "Return to Start" : "Launch 5-Profile Race"}
            </Button>
            <SegmentedControl
              ariaLabel="Spring tier"
              value={tier}
              onChange={(val) => {
                setTier(val);
              }}
              options={[
                { value: "micro", label: "Micro" },
                { value: "standard", label: "Standard" },
                { value: "expressive", label: "Expressive" },
              ]}
            />
          </Stack>

          <Stack gap="3">
            {profileSpecs.map((spec) => (
              <Surface key={spec.profile} padding="3" tier="recessed">
                <Stack gap="2">
                  <Stack direction="horizontal" justify="between" align="center" wrap>
                    <Stack direction="horizontal" gap="2" align="center" wrap>
                      <Heading level={4}>{spec.profile}</Heading>
                      {spec.profile === activeProfile ? (
                        <Chip label="Active" tone="brand" />
                      ) : undefined}
                      <Chip
                        label={`${spec.durationMs}ms · k=${spec.springConfig.stiffness} c=${spec.springConfig.damping} m=${spec.springConfig.mass}`}
                        tone="neutral"
                      />
                    </Stack>
                    <Text size="sm" muted>
                      {PROFILE_DESCRIPTIONS[spec.profile]}
                    </Text>
                  </Stack>
                  <div
                    style={{
                      position: "relative",
                      containerType: "inline-size",
                      height: 36,
                      borderRadius: 999,
                      backgroundColor: "var(--vx-neutral-3)",
                      border: "1px solid var(--vx-border-subtle)",
                      overflow: "hidden",
                      padding: 4,
                      boxSizing: "border-box",
                    }}
                  >
                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 999,
                        backgroundColor: "var(--vx-brand-9)",
                        transform: raceRun ? "translateX(calc(100cqw - 40px))" : "translateX(0px)",
                        transition:
                          spec.durationMs === 0
                            ? "none"
                            : `transform ${spec.durationMs}ms ${spec.cssLinear}`,
                      }}
                    />
                  </div>
                </Stack>
              </Surface>
            ))}
          </Stack>
        </Stack>
      </Card>

      <Card header="Natural Motion Primitives Showcase">
        <Stack gap="5">
          <Text size="sm" muted>
            Switch the toolbar Motion profile above (snappy, fluid, playful, calm, instant) and
            interact with each primitive below to feel real presence enter/exit, sliding indicators,
            smooth collapsible height interpolation, and spring number rolling.
          </Text>

          <Grid minColumnWidth={280} gap="4">
            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Presence Enter / Exit (Modal)
                </Text>
                <Text size="xs" muted>
                  Backdrop fade and surface scale/lift animate on mount and remain mounted cleanly
                  until exit finishes.
                </Text>
                <Button
                  size="sm"
                  emphasis="solid"
                  onPress={() => {
                    setPresenceModalOpen(true);
                  }}
                >
                  Open Presence Modal
                </Button>
                <Modal
                  open={presenceModalOpen}
                  onOpenChange={setPresenceModalOpen}
                  title={`Presence Transition (${activeProfile})`}
                  description={`Active duration scale: ${durationScale.toFixed(2)}×`}
                  footer={
                    <Button
                      size="sm"
                      emphasis="solid"
                      onPress={() => {
                        setPresenceModalOpen(false);
                      }}
                    >
                      Close Modal
                    </Button>
                  }
                >
                  <Text size="sm">
                    This modal enters and exits using the active Voloux motion profile springs.
                  </Text>
                </Modal>
              </Stack>
            </Surface>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Sliding Indicator (Tabs &amp; SegmentedControl)
                </Text>
                <SegmentedControl
                  ariaLabel="Motion primitive mode"
                  value={segmentChoice}
                  onChange={setSegmentChoice}
                  options={[
                    { value: "spring", label: "Spring" },
                    { value: "inertia", label: "Inertia" },
                    { value: "decay", label: "Decay" },
                  ]}
                />
                <Tabs
                  items={[
                    {
                      value: "overview",
                      label: "Overview",
                      content: "Active tab indicator glides smoothly between items.",
                    },
                    {
                      value: "physics",
                      label: "Physics",
                      content: `Profile: ${activeProfile} · Scale: ${durationScale.toFixed(2)}×`,
                    },
                    {
                      value: "tokens",
                      label: "Tokens",
                      content: "Synchronized across web CSS linear() and native springs.",
                    },
                  ]}
                />
              </Stack>
            </Surface>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Smooth Collapsible (Accordion)
                </Text>
                <Accordion
                  defaultOpenIds={["rk4"]}
                  items={[
                    {
                      id: "rk4",
                      title: "RK4 Spring Integration",
                      content:
                        "Heights expand and collapse smoothly using measured content bounds without abrupt jumps.",
                    },
                    {
                      id: "reduced",
                      title: "Reduced Motion Support",
                      content: "Respects prefers-reduced-motion and instant profile automatically.",
                    },
                  ]}
                />
              </Stack>
            </Surface>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Spring Number Rolling (StatCard &amp; ProgressRing)
                </Text>
                <Stack direction="horizontal" gap="4" align="center" wrap>
                  <ProgressRing
                    ariaLabel="Kinetic progress ring"
                    value={ringProgress}
                    showLabel
                    size={64}
                    strokeWidth={6}
                    tone={ringProgress === 100 ? "success" : "brand"}
                  />
                  <StatCard label="Active Throughput" value={`${rollingRevenue}`} delta="+14.2%" />
                </Stack>
                <Stack direction="horizontal" gap="2" wrap>
                  <Button
                    size="sm"
                    emphasis="soft"
                    onPress={() => {
                      setRingProgress((prev) => (prev >= 100 ? 20 : Math.min(100, prev + 20)));
                      setRollingRevenue((prev) => (prev >= 9000 ? 2450 : prev + 1375));
                    }}
                  >
                    Step Values
                  </Button>
                </Stack>
              </Stack>
            </Surface>
          </Grid>
        </Stack>
      </Card>

      <Card header="Kinetic & Optical Craft Showcase">
        <Stack gap="5">
          <Text size="sm" muted>
            Explore Voloux&apos;s hardware-accelerated micro-interactions: 120fps cursor specular
            spotlight, 3D micro-tilt, hover sheen sweeps, cursor-origin press ripples, SVG stroke
            draw-in, elastic switch elongation, animated number rolling, and validation error
            shakes.
          </Text>

          <Grid minColumnWidth={260} gap="4">
            <Surface
              tier="raised"
              emphasis="glass"
              tone="brand"
              radius="lg"
              padding="5"
              interactive
              tilt
              sheen
            >
              <Stack gap="2">
                <Heading level={4} size="sm">
                  3D Micro-Tilt &amp; Sheen
                </Heading>
                <Text size="xs" muted>
                  Move your pointer across this surface to inspect perspective tilt (±3.5°),
                  specular spotlight tracking, and diagonal hover glint.
                </Text>
              </Stack>
            </Surface>

            <Card
              tier="raised"
              emphasis="outline"
              tone="accent"
              interactive
              tilt
              sheen
              header={
                <Text size="sm" weight="semibold">
                  Ripple &amp; Magnetic CTA
                </Text>
              }
            >
              <Stack gap="3">
                <Text size="xs" muted>
                  Buttons combine magnetic pointer pull, cursor-origin press ripples, and hover
                  sheen.
                </Text>
                <Button emphasis="solid" tone="brand" size="sm">
                  Press Anywhere
                </Button>
              </Stack>
            </Card>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  SVG Check Draw &amp; Elastic Switch
                </Text>
                <Checkbox
                  label="Animated stroke checkmark"
                  checked={checkedDraw}
                  onCheckedChange={setCheckedDraw}
                />
                <Switch
                  label="Elastic thumb elongation"
                  checked={elasticOn}
                  onCheckedChange={setElasticOn}
                />
              </Stack>
            </Surface>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Rolling Gauge &amp; Arc Draw
                </Text>
                <Stack direction="horizontal" gap="4" align="center">
                  <ProgressRing
                    ariaLabel="Kinetic progress ring"
                    value={ringProgress}
                    showLabel
                    size={64}
                    strokeWidth={6}
                    tone={ringProgress === 100 ? "success" : "brand"}
                  />
                  <Stack gap="2">
                    <Button
                      size="sm"
                      emphasis="soft"
                      onPress={() => {
                        setRingProgress((prev) => (prev >= 100 ? 20 : Math.min(100, prev + 20)));
                      }}
                    >
                      Step +20%
                    </Button>
                  </Stack>
                </Stack>
              </Stack>
            </Surface>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Validation Shake Feedback
                </Text>
                <TextField
                  label="Workspace slug"
                  defaultValue="voloux-prod"
                  invalid={shakeInvalid}
                />
                {shakeInvalid ? (
                  <Text size="xs" tone="danger">
                    Slug already taken in this region.
                  </Text>
                ) : null}
                <Button
                  size="sm"
                  emphasis="outline"
                  tone={shakeInvalid ? "neutral" : "danger"}
                  onPress={() => {
                    setShakeInvalid((prev) => !prev);
                  }}
                >
                  {shakeInvalid ? "Clear Error" : "Trigger Invalid Shake"}
                </Button>
              </Stack>
            </Surface>

            <Surface tier="raised" emphasis="soft" radius="lg" padding="5">
              <Stack gap="3">
                <Text size="sm" weight="semibold">
                  Avatar Fan-Apart Hover
                </Text>
                <Text size="xs" muted>
                  Hover any avatar in the cluster to lift it and smoothly part neighboring members.
                </Text>
                <AvatarGroup
                  ariaLabel="Kinetic collaborator cluster"
                  max={4}
                  items={[
                    { id: "k-1", name: "Elena Rostova", presence: "online" },
                    { id: "k-2", name: "Marcus Vance", presence: "busy" },
                    { id: "k-3", name: "Sora Takahashi", presence: "away" },
                    { id: "k-4", name: "Nadia Al-Mansoor", presence: "online" },
                    { id: "k-5", name: "Liam O'Connor", presence: "offline" },
                  ]}
                />
              </Stack>
            </Surface>
          </Grid>
        </Stack>
      </Card>
    </Stack>
  );
}

const meta = {
  title: "Design Labs/Motion Physics Lab",
  component: MotionPhysicsLabView,
  parameters: {
    docs: {
      description: {
        component:
          "Interactive RK4 spring curve plotter, 5-profile motion race, live stiffness/damping/mass sliders, tactile press pad, and reduced-motion simulator powered by @voloux/ui/motion.",
      },
    },
  },
} satisfies Meta<typeof MotionPhysicsLabView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SpringPhysicsLab: Story = {};
