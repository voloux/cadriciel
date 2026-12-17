import { useState } from "react";

import { Badge, Button, Stack, Surface, Text, TopAppBar, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const meta = {
  title: "Components/Navigation/TopAppBar",
  component: TopAppBar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Page header bar with optional back navigation, large-title scroll transition, leading/trailing action slots, and RTL layout support.",
      },
    },
  },
  argTypes: {
    leading: { table: { disable: true } },
    actions: { table: { disable: true } },
    title: {
      control: "text",
      description: "Primary heading text displayed in the app bar.",
      table: { category: "Content" },
    },
    subtitle: {
      control: "text",
      description: "Secondary descriptor text shown alongside or beneath the title.",
      table: { category: "Content" },
    },
    largeTitle: {
      control: "boolean",
      description: "Renders an expanded hero title that condenses when scrolled.",
      table: { category: "Appearance" },
    },
    scrolled: {
      control: "boolean",
      description: "Applies scrolled elevation and condensed title styling.",
      table: { category: "State" },
    },
    backLabel: {
      control: "text",
      description: "Label for the back button rendered when onBack is provided.",
      table: { category: "Content" },
    },
    safeArea: {
      control: "boolean",
      description: "Adds top safe-area inset padding for mobile status bars.",
      table: { category: "Appearance" },
    },
    sticky: {
      control: "boolean",
      description: "Pins the app bar to the top of its scroll container.",
      table: { category: "Behavior" },
    },
    dir: {
      control: "select",
      options: ["ltr", "rtl"],
      description: "Reading direction controlling back icon orientation and slot alignment.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the header navigation.",
      table: { category: "Accessibility" },
    },
    onBack: {
      action: "backPressed",
      description: "Called when the back navigation button is pressed.",
      table: { category: "Events" },
    },
  },
  args: {
    title: "Workspace Overview",
    subtitle: "Production cluster",
    largeTitle: false,
    scrolled: false,
    backLabel: "Back",
    safeArea: false,
    sticky: false,
    dir: "ltr",
    ariaLabel: "Primary page navigation",
  },
} satisfies Meta<typeof TopAppBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Surface padding={0} tier="raised">
      <TopAppBar
        {...args}
        actions={
          <Stack align="center" direction="horizontal" gap="2">
            <Button emphasis="ghost" size="sm">
              Share
            </Button>
            <Button emphasis="solid" size="sm" tone="brand">
              Deploy
            </Button>
          </Stack>
        }
      />
    </Surface>
  ),
};

export const LargeTitleAndScrollTransition: Story = {
  render: function LargeTitleAndScrollTransitionRender() {
    const [scrolled, setScrolled] = useState(false);

    return (
      <Stack gap="4">
        <Stack align="center" direction="horizontal" gap="3">
          <Button
            emphasis="outline"
            onPress={() => {
              setScrolled((prev) => !prev);
            }}
            size="sm"
          >
            {scrolled ? "Simulate Top of Page" : "Simulate Scrolled State"}
          </Button>
          <Text size="sm">Current state: {scrolled ? "scrolled" : "at top"}</Text>
        </Stack>

        <Surface padding={0} tier="raised">
          <TopAppBar
            actions={
              <Button emphasis="soft" size="sm" tone="brand">
                New Issue
              </Button>
            }
            ariaLabel="Release roadmap navigation"
            largeTitle
            scrolled={scrolled}
            subtitle="14 active milestones"
            title="Release Roadmap"
          />
          <Stack gap="2" style={{ padding: 16 }}>
            <Text size="sm">
              Toggle the scroll state to preview the elevated scrolled header appearance and compact
              title behavior.
            </Text>
          </Stack>
        </Surface>
      </Stack>
    );
  },
};

export const WithBackNavigationAndLeadingSlot: Story = {
  render: function WithBackNavigationAndLeadingSlotRender() {
    const [depth, setDepth] = useState(2);

    return (
      <Stack gap="4">
        <Surface padding={0} tier="raised">
          <TopAppBar
            actions={
              <Stack align="center" direction="horizontal" gap="2">
                <Badge tone="success">Live</Badge>
                <Button emphasis="ghost" size="sm">
                  Settings
                </Button>
              </Stack>
            }
            ariaLabel="Project details navigation"
            backLabel="Projects"
            onBack={
              depth > 1
                ? () => {
                    setDepth((current) => Math.max(1, current - 1));
                  }
                : undefined
            }
            subtitle={`Navigation depth: ${depth}`}
            title={depth > 1 ? "API Gateway Details" : "All Projects"}
          />
        </Surface>

        <Surface padding={0} tier="raised">
          <TopAppBar
            actions={
              <Button emphasis="outline" size="sm">
                Export
              </Button>
            }
            ariaLabel="Analytics console navigation"
            leading={
              <Badge emphasis="soft" tone="brand">
                v2.4
              </Badge>
            }
            subtitle="Custom leading slot instead of back button"
            title="Analytics Console"
          />
        </Surface>
      </Stack>
    );
  },
};

export const RightToLeftLayout: Story = {
  render: () => (
    <Surface padding={0} tier="raised">
      <TopAppBar
        actions={
          <Button emphasis="solid" size="sm" tone="brand">
            حفظ
          </Button>
        }
        ariaLabel="RTL profile navigation"
        backLabel="رجوع"
        dir="rtl"
        onBack={() => undefined}
        subtitle="إعدادات الحساب"
        title="الملف الشخصي"
      />
    </Surface>
  ),
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          padding: 32,
          borderRadius: 20,
          backgroundImage:
            scheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <TopAppBar
          actions={
            <Stack align="center" direction="horizontal" gap="2">
              <Button emphasis="glass" size="sm">
                Share
              </Button>
              <Button emphasis="solid" size="sm" tone="accent">
                Publish
              </Button>
            </Stack>
          }
          ariaLabel="Liquid glass app bar"
          scrolled
          subtitle="Liquid Glass preset over ambient mesh"
          title="Design System Studio"
        />
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
