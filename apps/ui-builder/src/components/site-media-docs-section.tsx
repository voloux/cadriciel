"use client";

import {
  Accordion,
  AspectRatio,
  AudioPlayer,
  Blockquote,
  Button,
  Card,
  Carousel,
  CodeBlock,
  Collapsible,
  DiffViewer,
  Grid,
  Heading,
  Icon,
  Image,
  ImageCropper,
  MapSurface,
  Masonry,
  QrCode,
  ScrollArea,
  Stack,
  Surface,
  Text,
  VideoPlayer,
} from "@voloux/ui";

import { sampleMedia } from "../constants/sample-media";

import type { ReactElement } from "react";

import type { SiteMediaDocsSectionProps } from "../types/site-media-docs-section-props";

const SDK_SNIPPET = `import { VolouxProvider, Button, Card } from "@voloux/ui";
import config from "./voloux.config.json";

export function NorthstarApp() {
  return (
    <VolouxProvider config={config}>
      <Card header="Live Design System">
        <Button>Deploy Tokens</Button>
      </Card>
    </VolouxProvider>
  );
}`;

const CONFIG_DIFF_BEFORE = `{
  "preset": "flat",
  "palette": { "brand": "#2563EB", "neutral": "#64748B" },
  "geometry": { "spacingUnit": 4, "radiusBase": 6 }
}`;

const CONFIG_DIFF_AFTER = `{
  "preset": "liquid-glass",
  "palette": { "brand": "#007AFF", "neutral": "#8E8E93" },
  "geometry": { "spacingUnit": 4, "radiusBase": 14 },
  "color": { "preserveBrandSeed": true }
}`;

export function SiteMediaDocsSection({
  onNotify,
  onOpenLightbox,
}: SiteMediaDocsSectionProps): ReactElement {
  return (
    <section id="media" aria-label="Media studio and engineering documentation">
      <Stack gap="4">
        <Stack gap="1">
          <Heading level={2}>Media Studio, Editorial & Docs</Heading>
          <Text size="sm" muted>
            Rich visual galleries, interactive maps, audio/video playback, asset cropping, syntax
            blocks, and configuration diffs.
          </Text>
        </Stack>

        <Card header="Featured Architecture Highlights">
          <Carousel
            slides={[
              {
                id: "slide-1",
                content: (
                  <Surface tier="recessed" padding="5" radius="md">
                    <Stack gap="2">
                      <Heading level={4}>Perceptual OKLCH Token Engine</Heading>
                      <Text size="sm" muted>
                        Every semantic ramp compiles deterministically with WCAG 2.2 and APCA
                        contrast validation built directly into the pipeline.
                      </Text>
                    </Stack>
                  </Surface>
                ),
              },
              {
                id: "slide-2",
                content: (
                  <Surface tier="recessed" padding="5" radius="md">
                    <Stack gap="2">
                      <Heading level={4}>Refractive Surface & Glass Optics</Heading>
                      <Text size="sm" muted>
                        Tune translucency blur, backdrop saturation, fresnel edges, specular
                        highlights, and pointer-reactive lighting in real time.
                      </Text>
                    </Stack>
                  </Surface>
                ),
              },
              {
                id: "slide-3",
                content: (
                  <Surface tier="recessed" padding="5" radius="md">
                    <Stack gap="2">
                      <Heading level={4}>RK4 Spring Physics & Tactile Feedback</Heading>
                      <Text size="sm" muted>
                        Micro, standard, and expressive spring tiers govern gestures, drag-and-drop,
                        resizing, and numeric scrubbing uniformly.
                      </Text>
                    </Stack>
                  </Surface>
                ),
              },
            ]}
          />
        </Card>

        <Masonry columns={2} gap="4">
          <Card
            header="Coastal Architecture Study"
            footer={
              <Button
                size="sm"
                emphasis="soft"
                leadingIcon={<Icon name="arrows-fullscreen" size="sm" />}
                onPress={() => {
                  onOpenLightbox(0);
                }}
              >
                Inspect in Lightbox
              </Button>
            }
          >
            <AspectRatio ratio={16 / 9}>
              <Image
                src={sampleMedia.landscapePhoto}
                alt="Architectural coastal horizon illustration"
              />
            </AspectRatio>
          </Card>

          <Card header="Design Principles">
            <Stack gap="3">
              <Blockquote author="Maya Lin, Design Systems Lead">
                Great software feels cohesive because every surface, control, and motion curve obeys
                one shared physical contract rather than ad-hoc overrides.
              </Blockquote>
              <Collapsible trigger="View Token Compilation Guarantees">
                <Text size="sm" muted>
                  All 8 semantic ramps generate 12 perceptual lightness steps in light and dark
                  schemes, emitting standard CSS variables, Tailwind theme tokens, and React Native
                  constants from a single JSON configuration.
                </Text>
              </Collapsible>
            </Stack>
          </Card>

          <Card header="Product Walkthrough Video">
            <VideoPlayer
              src={sampleMedia.sampleVideo}
              poster={sampleMedia.videoPoster}
              title="Northstar 3.4 Architecture Overview"
            />
          </Card>

          <Card header="Engineering Briefing Podcast">
            <Stack gap="3">
              <AudioPlayer
                src={sampleMedia.sampleAudio}
                title="Episode 19 · OKLCH & Concentric Radii"
                durationSec={245}
              />
              <Text size="xs" muted>
                Recorded live with the Northstar platform engineering team.
              </Text>
            </Stack>
          </Card>
        </Masonry>

        <Grid minColumnWidth={280} gap="4">
          <Card header="Brand Asset Cropper">
            <ImageCropper src={sampleMedia.architecturePhoto} alt="Northstar architecture cover" />
          </Card>

          <Card
            header="Global Edge Presence"
            footer={
              <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
                <Stack gap="1">
                  <Text size="xs" weight="semibold">
                    Mobile Companion App
                  </Text>
                  <Text size="xs" muted>
                    Scan to preview your config on iOS & Android
                  </Text>
                </Stack>
                <QrCode value="https://voloux.dev/ui-builder" size={92} />
              </Stack>
            }
          >
            <MapSurface
              center={{ lat: 37.7749, lng: -122.4194 }}
              markers={[
                {
                  id: "sf",
                  label: "San Francisco HQ",
                  lat: 37.7897,
                  lng: -122.4014,
                  description: "Core design & runtime studio",
                },
                {
                  id: "oak",
                  label: "East Bay Optics Lab",
                  lat: 37.8044,
                  lng: -122.2712,
                  description: "Hardware & motion prototyping",
                },
              ]}
            />
          </Card>
        </Grid>

        <Grid minColumnWidth={300} gap="4">
          <Card header="Quickstart Integration">
            <CodeBlock code={SDK_SNIPPET} language="tsx" />
          </Card>

          <Card header="Configuration Change Diff">
            <DiffViewer before={CONFIG_DIFF_BEFORE} after={CONFIG_DIFF_AFTER} />
          </Card>
        </Grid>

        <Grid minColumnWidth={280} gap="4">
          <Card header="Release Changelog (ScrollArea)">
            <ScrollArea style={{ maxHeight: 190 }}>
              <Stack gap="3">
                <Text size="sm">
                  <strong>v3.4.2:</strong> Improved backdrop saturation clamping on high-contrast
                  presets and verified APCA readability across nested glass cards.
                </Text>
                <Text size="sm">
                  <strong>v3.4.1:</strong> Added concentric border radius propagation so inner
                  badges and buttons nest cleanly inside outer cards.
                </Text>
                <Text size="sm">
                  <strong>v3.4.0:</strong> Shipped full drag-and-drop Kanban reordering, swipeable
                  list triage, and numeric scrub-drag multipliers.
                </Text>
                <Text size="sm">
                  <strong>v3.3.5:</strong> Added deterministic JSON schema export and lossless
                  configuration round-tripping across all 16 visual presets.
                </Text>
              </Stack>
            </ScrollArea>
          </Card>

          <Card
            header="Frequently Asked Questions"
            footer={
              <Button
                size="sm"
                emphasis="soft"
                onPress={() => {
                  onNotify("Support Docs Opened", "Loaded full FAQ & API guide.", "info");
                }}
              >
                Browse All Guides
              </Button>
            }
          >
            <Accordion
              items={[
                {
                  id: "faq-1",
                  title: "How do JSON config imports work?",
                  content:
                    "Drop any valid voloux.config.json file onto the left panel or click Import JSON. Every field is validated against the full Voloux v1.0 schema and applied immediately.",
                },
                {
                  id: "faq-2",
                  title: "Does one config govern both Web and React Native?",
                  content:
                    "Yes. The same JSON contract compiles tokens, typography, geometry, and spring motion for React Web and React Native targets.",
                },
                {
                  id: "faq-3",
                  title: "How does automatic contrast auditing work?",
                  content:
                    "Every light and dark semantic pair is continuously scored against WCAG 2.2 ratios and APCA Lc targets inside the JSON & Audit tab.",
                },
              ]}
            />
          </Card>
        </Grid>
      </Stack>
    </section>
  );
}
