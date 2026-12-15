import { useState } from "react";
import { fn } from "storybook/test";

import { StructuralIcon } from "@voloux/primitives";
import { useColorScheme } from "@voloux/surface";
import { BottomTabBar, Stack, Surface, Text, VolouxProvider } from "@voloux/ui";

import { ambientMeshBackground } from "../../constants/ambient-mesh-background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

const tones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const defaultItems: ComponentProps<typeof BottomTabBar>["items"] = [
  {
    id: "home",
    label: "Home",
    icon: <StructuralIcon name="star" size={18} />,
    activeIcon: <StructuralIcon name="check-circle" size={18} />,
  },
  { id: "search", label: "Search", icon: <StructuralIcon name="search" size={18} /> },
  { id: "inbox", label: "Inbox", icon: <StructuralIcon name="send" size={18} />, badge: 6 },
  {
    id: "alerts",
    label: "Alerts",
    icon: <StructuralIcon name="alert-circle" size={18} />,
    badge: 120,
  },
  { id: "profile", label: "Profile", icon: <StructuralIcon name="info" size={18} /> },
];

const meta = {
  title: "Components/Navigation/BottomTabBar",
  component: BottomTabBar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Mobile primary destination bar supporting active icons, numeric badges, floating pill mode, and reselect callbacks.",
      },
    },
  },
  argTypes: {
    activeId: {
      control: "select",
      options: ["home", "search", "inbox", "alerts", "profile"],
      description: "Identifier of the currently selected destination tab.",
      table: { category: "State" },
    },
    floating: {
      control: "boolean",
      description: "Renders the tab bar as an inset floating pill rather than edge-to-edge.",
      table: { category: "Appearance" },
    },
    safeArea: {
      control: "boolean",
      description: "Adds bottom safe-area inset padding for mobile home indicators.",
      table: { category: "Appearance" },
    },
    showLabels: {
      control: "boolean",
      description: "Displays text labels beneath tab icons.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to active tab indicators and badges.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the navigation bar.",
      table: { category: "Accessibility" },
    },
    items: { table: { disable: true } },
    onSelect: {
      action: "selected",
      description: "Called with the destination ID when a different tab is pressed.",
      table: { category: "Events" },
    },
    onReselect: {
      action: "reselected",
      description: "Called when the already-active tab is pressed again (e.g. scroll to top).",
      table: { category: "Events" },
    },
  },
  args: {
    items: defaultItems,
    activeId: "home",
    floating: false,
    safeArea: false,
    showLabels: true,
    tone: "brand",
    ariaLabel: "Primary mobile navigation",
    onSelect: fn(),
  },
} satisfies Meta<typeof BottomTabBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [activeOverride, setActiveOverride] = useState<{
      readonly base: string;
      readonly value: string;
    }>({ base: args.activeId, value: args.activeId });
    const activeId = activeOverride.base === args.activeId ? activeOverride.value : args.activeId;
    const setActiveId = (nextId: string): void => {
      setActiveOverride({ base: args.activeId, value: nextId });
    };

    return (
      <Surface padding="4" style={{ maxWidth: 440 }} tier="raised">
        <Stack gap="4">
          <Text size="sm">Active tab: {activeId}</Text>
          <BottomTabBar
            {...args}
            activeId={activeId}
            onSelect={(id) => {
              setActiveId(id);
              args.onSelect(id);
            }}
          />
        </Stack>
      </Surface>
    );
  },
};

export const FloatingAndIconOnlyModes: Story = {
  render: function FloatingAndIconOnlyModesRender() {
    const [floatingTab, setFloatingTab] = useState("inbox");
    const [iconOnlyTab, setIconOnlyTab] = useState("search");

    return (
      <Stack gap="5" style={{ maxWidth: 440 }}>
        <Stack gap="2">
          <Text size="sm" weight="medium">
            Floating Pill Style
          </Text>
          <BottomTabBar
            activeId={floatingTab}
            floating
            items={defaultItems}
            onSelect={setFloatingTab}
            safeArea={false}
          />
        </Stack>

        <Stack gap="2">
          <Text size="sm" weight="medium">
            Icon-Only (showLabels=false)
          </Text>
          <BottomTabBar
            activeId={iconOnlyTab}
            floating
            items={defaultItems}
            onSelect={setIconOnlyTab}
            safeArea={false}
            showLabels={false}
          />
        </Stack>
      </Stack>
    );
  },
};

export const ReselectAndDisabledTab: Story = {
  render: function ReselectAndDisabledTabRender() {
    const [activeId, setActiveId] = useState("home");
    const [eventLog, setEventLog] = useState("Tap a tab, or tap the active tab again to reselect.");

    const itemsWithDisabled: ComponentProps<typeof BottomTabBar>["items"] = [
      { id: "home", label: "Home", icon: <StructuralIcon name="star" size={18} /> },
      { id: "feed", label: "Feed", icon: <StructuralIcon name="file" size={18} />, badge: "New" },
      {
        id: "billing",
        label: "Billing",
        icon: <StructuralIcon name="info" size={18} />,
        disabled: true,
      },
      {
        id: "settings",
        label: "Settings",
        icon: <StructuralIcon name="more-horizontal" size={18} />,
      },
    ];

    return (
      <Surface padding="4" style={{ maxWidth: 440 }} tier="raised">
        <Stack gap="4">
          <Text size="sm">{eventLog}</Text>
          <BottomTabBar
            activeId={activeId}
            items={itemsWithDisabled}
            onReselect={(id) => {
              setEventLog(`Reselected active tab "${id}" (e.g. scroll to top).`);
            }}
            onSelect={(id) => {
              setActiveId(id);
              setEventLog(`Navigated to tab "${id}".`);
            }}
            safeArea={false}
          />
        </Stack>
      </Surface>
    );
  },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="4" style={{ maxWidth: 440 }}>
      {(["brand", "secondary", "accent", "success", "danger"] as const).map((tone) => (
        <Stack gap="1" key={tone}>
          <Text size="xs" weight="medium">
            Tone: {tone}
          </Text>
          <BottomTabBar
            activeId="inbox"
            items={defaultItems.slice(0, 4)}
            onSelect={() => undefined}
            safeArea={false}
            tone={tone}
          />
        </Stack>
      ))}
    </Stack>
  ),
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();
  const [activeId, setActiveId] = useState("inbox");

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          padding: 32,
          borderRadius: 20,
          maxWidth: 480,
          backgroundImage:
            scheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Stack gap="4">
          <Text size="sm" weight="medium">
            Floating Liquid Glass BottomTabBar over ambient mesh (active: {activeId})
          </Text>
          <BottomTabBar
            activeId={activeId}
            floating
            items={defaultItems}
            onSelect={setActiveId}
            safeArea={false}
            tone="accent"
          />
        </Stack>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
