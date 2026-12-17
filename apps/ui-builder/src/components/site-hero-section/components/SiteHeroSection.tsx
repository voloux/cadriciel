"use client";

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
import { useMvcController } from "@voloux/ui/core";

import { sampleMedia } from "../../../constants/sample_media.ts";
import { heroSnapshotCopy } from "../constants/hero_snapshot_copy.ts";
import { heroTourSteps } from "../constants/hero_tour_steps.ts";
import { SiteHeroSectionController } from "../controllers/site_hero_section_controller.ts";

import type { ReactElement } from "react";

import type { SiteHeroSectionProps } from "../types/site_hero_section_props.ts";
import type { SiteHeroSectionState } from "../types/site_hero_section_state.ts";

export function SiteHeroSection({
  onNotify,
  onOpenCommandPalette,
  onJumpToSection,
}: SiteHeroSectionProps): ReactElement {
  const [state, controller] = useMvcController<SiteHeroSectionState, SiteHeroSectionController>(
    () => new SiteHeroSectionController(),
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
                    controller.openTour();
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
                  label={`Start Free Trial (${state.planTarget})`}
                  onPress={() => {
                    onNotify(
                      "Trial Workspace Provisioned",
                      `Spinning up Northstar ${state.planTarget} starter environment.`,
                      "success",
                    );
                  }}
                  onSelectMenuItem={(id) => {
                    controller.selectPlanTarget(id, onNotify);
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
                  pressed={state.liveSync}
                  onPressedChange={(next) => {
                    controller.toggleLiveSync(next, onNotify);
                  }}
                >
                  {state.liveSync ? "Live Sync: On" : "Live Sync: Off"}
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
                      emphasis={state.layoutDensityPreview === "product" ? "solid" : "outline"}
                      size="sm"
                      onPress={() => {
                        controller.setSnapshotMode("product");
                      }}
                    >
                      Product
                    </Button>
                    <Button
                      emphasis={state.layoutDensityPreview === "docs" ? "solid" : "outline"}
                      size="sm"
                      onPress={() => {
                        controller.setSnapshotMode("docs");
                      }}
                    >
                      Docs
                    </Button>
                    <Button
                      emphasis={state.layoutDensityPreview === "api" ? "solid" : "outline"}
                      size="sm"
                      onPress={() => {
                        controller.setSnapshotMode("api");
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
                      value={state.customerRating}
                      onChange={(next) => {
                        controller.setCustomerRating(next, onNotify);
                      }}
                    />
                    <Text size="xs" muted>
                      {state.customerRating}.0 / 5
                    </Text>
                  </Stack>
                </Stack>
              }
            >
              <Stack gap="4">
                <Text size="sm" muted>
                  {heroSnapshotCopy[state.layoutDensityPreview]}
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
        open={state.tourOpen}
        steps={heroTourSteps}
        onFinish={() => {
          controller.finishTour(onNotify);
        }}
        onSkip={() => {
          controller.closeTour();
        }}
      />
    </section>
  );
}
