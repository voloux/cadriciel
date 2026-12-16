"use client";

import { useState } from "react";

import {
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  ButtonGroup,
  Card,
  Chip,
  Coachmark,
  CopyButton,
  Divider,
  Grid,
  Heading,
  Highlight,
  HoverCard,
  Icon,
  InlineCode,
  Kbd,
  Link,
  Rating,
  ReactionPicker,
  SplitButton,
  Stack,
  Surface,
  Text,
  ToggleButton,
  Tooltip,
} from "@voloux/ui";

import { sampleMedia } from "../constants/sample-media";

import type { ReactElement } from "react";

import type { SiteHeroSectionProps } from "../types/site-hero-section-props";

const HERO_TOUR_STEPS = [
  {
    id: "step-presets",
    targetLabel: "Left Configurator Panel",
    title: "Switch visual systems in one click",
    description:
      "Try any of the 16 presets or 10 curated brand themes on the left and watch every surface, shadow, and token update live.",
  },
  {
    id: "step-workspace",
    targetLabel: "Live Product Workspace",
    title: "Test real multi-component layouts",
    description:
      "Scroll through analytics, operations, scheduling, forms, media, and collaboration surfaces powered by all 126 components.",
  },
  {
    id: "step-export",
    targetLabel: "JSON Import & Export",
    title: "Save and share voloux.config.json",
    description:
      "Download your tuned configuration as a schema-validated JSON file or drop an existing config onto the left panel to load it.",
  },
] as const;

const SNAPSHOT_COPY: Readonly<Record<"product" | "docs" | "api", string>> = {
  product:
    "Every control across this website inherits your left-panel configuration in real time — from OKLCH color ramps and glass optics to spring motion and corner radii.",
  docs: "Structured prose, code snippets, keyboard hints, and interactive diagrams inherit your font roles, scale ratio, and contrast target automatically.",
  api: "Typed tokens compile cleanly to Web CSS custom properties, Tailwind v4 themes, and React Native token modules from a single JSON source.",
};

export function SiteHeroSection({
  onNotify,
  onOpenCommandPalette,
  onJumpToSection,
}: SiteHeroSectionProps): ReactElement {
  const [tourOpen, setTourOpen] = useState(false);
  const [liveSync, setLiveSync] = useState(true);
  const [planTarget, setPlanTarget] = useState("Cloud");
  const [customerRating, setCustomerRating] = useState(5);
  const [layoutDensityPreview, setLayoutDensityPreview] = useState<"product" | "docs" | "api">(
    "product",
  );

  return (
    <section id="overview" aria-label="Platform overview">
      <Surface padding="6" radius="xl" tier="raised">
        <Stack gap="5">
          <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
            <Stack direction="horizontal" align="center" gap="2" wrap>
              <Badge label="Release 3.4" tone="brand" />
              <Chip label="Unified Workspace" />
              <Chip label="Multi-Region Edge" />
              <Chip label="APCA Contrast Checked" />
            </Stack>
            <Stack direction="horizontal" align="center" gap="2">
              <Tooltip content="Open the interactive 3-step guided walkthrough">
                <Button
                  emphasis="soft"
                  size="sm"
                  leadingIcon={<Icon name="compass" size="sm" />}
                  onPress={() => {
                    setTourOpen(true);
                  }}
                >
                  Guided Tour
                </Button>
              </Tooltip>
              <Tooltip content="Jump to any section with keyboard search">
                <Button
                  emphasis="outline"
                  size="sm"
                  onPress={onOpenCommandPalette}
                  trailingIcon={<Kbd keys={["mod", "K"]} />}
                >
                  Quick Jump
                </Button>
              </Tooltip>
            </Stack>
          </Stack>

          <Grid minColumnWidth={300} gap="6">
            <Stack gap="4" justify="center">
              <Heading level={1}>
                Build, ship, and operate modern digital products from one cohesive platform.
              </Heading>
              <Text size="lg" muted>
                <Highlight
                  text="Northstar brings real-time telemetry, sprint planning, rich documentation, customer billing, and AI-assisted reviews together in a single responsive workspace."
                  queries={["real-time telemetry", "sprint planning", "AI-assisted reviews"]}
                />
              </Text>

              <Stack direction="horizontal" align="center" gap="3" wrap>
                <SplitButton
                  label={`Start Free Trial (${planTarget})`}
                  onPress={() => {
                    onNotify(
                      "Trial Workspace Provisioned",
                      `Spinning up Northstar ${planTarget} starter environment.`,
                      "success",
                    );
                  }}
                  onSelectMenuItem={(id) => {
                    if (id === "self-hosted") {
                      setPlanTarget("Self-Hosted");
                    } else if (id === "enterprise") {
                      setPlanTarget("Enterprise");
                    } else {
                      setPlanTarget("Cloud");
                    }
                    onNotify("Deployment Target Updated", `Selected ${id} environment.`, "info");
                  }}
                  menuItems={[
                    { id: "cloud", label: "Northstar Cloud (Managed)" },
                    { id: "self-hosted", label: "Self-Hosted VPC" },
                    { id: "enterprise", label: "Dedicated Enterprise Cluster" },
                  ]}
                />
                <Button
                  emphasis="outline"
                  onPress={() => {
                    onJumpToSection("workspace");
                  }}
                >
                  Explore Live Workspace
                </Button>
                <ToggleButton
                  pressed={liveSync}
                  onPressedChange={(next) => {
                    setLiveSync(next);
                    onNotify(
                      next ? "Live Sync Enabled" : "Live Sync Paused",
                      next
                        ? "Streaming workspace updates every 2 seconds."
                        : "Manual refresh mode enabled.",
                      "info",
                    );
                  }}
                >
                  {liveSync ? "Live Sync: On" : "Live Sync: Off"}
                </ToggleButton>
              </Stack>

              <Stack direction="horizontal" align="center" gap="3" wrap>
                <Surface tier="recessed" radius="md" padding="2">
                  <Stack direction="horizontal" align="center" gap="2">
                    <InlineCode>npx northstar init --template workspace</InlineCode>
                    <CopyButton value="npx northstar init --template workspace" />
                  </Stack>
                </Surface>
                <Link
                  href="#media"
                  onPress={() => {
                    onJumpToSection("media");
                  }}
                >
                  Read Architecture Docs →
                </Link>
              </Stack>
            </Stack>

            <Card
              header={
                <Stack direction="horizontal" align="center" justify="between" gap="2" wrap>
                  <Stack direction="horizontal" align="center" gap="2">
                    <Icon name="stars" size="sm" tone="brand" />
                    <Text weight="semibold" size="sm">
                      Platform Snapshot
                    </Text>
                  </Stack>
                  <ButtonGroup>
                    <Button
                      emphasis={layoutDensityPreview === "product" ? "solid" : "outline"}
                      size="sm"
                      onPress={() => {
                        setLayoutDensityPreview("product");
                      }}
                    >
                      Product
                    </Button>
                    <Button
                      emphasis={layoutDensityPreview === "docs" ? "solid" : "outline"}
                      size="sm"
                      onPress={() => {
                        setLayoutDensityPreview("docs");
                      }}
                    >
                      Docs
                    </Button>
                    <Button
                      emphasis={layoutDensityPreview === "api" ? "solid" : "outline"}
                      size="sm"
                      onPress={() => {
                        setLayoutDensityPreview("api");
                      }}
                    >
                      API
                    </Button>
                  </ButtonGroup>
                </Stack>
              }
              footer={
                <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
                  <Stack direction="horizontal" align="center" gap="2">
                    <AvatarGroup
                      items={[
                        { id: "m1", name: "Maya Lin", src: sampleMedia.avatarMaya },
                        { id: "m2", name: "Liam O'Connor", src: sampleMedia.avatarLiam },
                        { id: "m3", name: "Priya Kapoor", src: sampleMedia.avatarPriya },
                        { id: "m4", name: "Devon Park" },
                      ]}
                    />
                    <HoverCard
                      trigger={
                        <Stack direction="horizontal" align="center" gap="1">
                          <Avatar name="Maya Lin" src={sampleMedia.avatarMaya} size="xs" />
                          <Text size="xs" weight="medium">
                            Led by Maya Lin
                          </Text>
                        </Stack>
                      }
                      content="Principal Design Systems Architect — overseeing cross-platform tokens, optics, and accessibility guarantees."
                    />
                  </Stack>
                  <Stack direction="horizontal" align="center" gap="2">
                    <Rating
                      value={customerRating}
                      onChange={(next) => {
                        setCustomerRating(next);
                        onNotify(
                          "Thanks for Rating",
                          `Recorded ${next}/5 platform score.`,
                          "brand",
                        );
                      }}
                    />
                    <Text size="xs" muted>
                      {customerRating}.0 / 5
                    </Text>
                  </Stack>
                </Stack>
              }
            >
              <Stack gap="4">
                <Text size="sm" muted>
                  {SNAPSHOT_COPY[layoutDensityPreview]}
                </Text>
                <Divider />
                <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
                  <Stack gap="1">
                    <Text size="xs" muted>
                      Community Release Pulse
                    </Text>
                    <ReactionPicker
                      reactions={[
                        { id: "rocket", emoji: "🚀", label: "Ship it", count: 42 },
                        { id: "sparkles", emoji: "✨", label: "Clean UI", count: 29 },
                        { id: "fire", emoji: "🔥", label: "Fast", count: 18 },
                      ]}
                    />
                  </Stack>
                  <Button
                    size="sm"
                    onPress={() => {
                      onJumpToSection("forms");
                    }}
                  >
                    Configure Account
                  </Button>
                </Stack>
              </Stack>
            </Card>
          </Grid>
        </Stack>
      </Surface>

      <Coachmark
        open={tourOpen}
        steps={HERO_TOUR_STEPS}
        onFinish={() => {
          setTourOpen(false);
          onNotify("Tour Complete", "Try editing any control on the left panel.", "success");
        }}
        onSkip={() => {
          setTourOpen(false);
        }}
      />
    </section>
  );
}
