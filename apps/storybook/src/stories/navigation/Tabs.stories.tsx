import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Icon, Stack, Surface, Tabs, Text, VolouxProvider } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const variants = ["underline", "pill", "segmented", "glass"] as const;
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

const defaultItems: ComponentProps<typeof Tabs>["items"] = [
  {
    value: "overview",
    label: "Overview",
    icon: <Icon name="grid" size={16} />,
    content: (
      <Surface padding="4" tier="raised">
        <Text size="sm">
          Project health is nominal across all 3 regional clusters with 99.98% uptime.
        </Text>
      </Surface>
    ),
  },
  {
    value: "deployments",
    label: "Deployments",
    badge: 5,
    content: (
      <Surface padding="4" tier="raised">
        <Text size="sm">
          5 deployments completed in the last 24 hours. Zero rollbacks triggered.
        </Text>
      </Surface>
    ),
  },
  {
    value: "logs",
    label: "Logs",
    icon: <Icon name="file-earmark-text" size={16} />,
    content: (
      <Surface padding="4" tier="raised">
        <Text size="sm">Streaming structured application logs from production replicas.</Text>
      </Surface>
    ),
  },
  {
    value: "billing",
    label: "Billing",
    disabled: true,
    content: (
      <Surface padding="4" tier="raised">
        <Text size="sm">Billing details require workspace administrator permissions.</Text>
      </Surface>
    ),
  },
];

const meta = {
  title: "Components/Navigation/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible WAI-ARIA tablist with underline, pill, segmented, and glass variants, keyboard arrow navigation, badges, and RTL support.",
      },
    },
  },
  argTypes: {
    items: { table: { disable: true } },
    variant: {
      control: "select",
      options: variants,
      description: "Visual style of the tab list and active indicator.",
      table: { category: "Appearance" },
    },
    orientation: {
      control: "select",
      options: ["horizontal", "vertical"],
      description: "Axis along which tabs are arranged and navigated with arrow keys.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to active tab indicators.",
      table: { category: "Appearance" },
    },
    fullWidth: {
      control: "boolean",
      description: "Distributes tabs evenly across the full container width.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the tablist element.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Called with the newly selected tab value.",
      table: { category: "Events" },
    },
  },
  args: {
    items: defaultItems,
    defaultValue: "overview",
    variant: "underline",
    orientation: "horizontal",
    tone: "brand",
    fullWidth: false,
    ariaLabel: "Project sections",
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const deploymentsTab = canvas.getByRole("tab", { name: /Deployments/i });
    await userEvent.click(deploymentsTab);
    await expect(deploymentsTab).toHaveAttribute("aria-selected", "true");
    await waitFor(
      async () => {
        const panel = canvas.getByRole("tabpanel");
        await expect(panel).toBeVisible();
        await expect(getComputedStyle(panel).opacity).toBe("1");
        await expect(
          canvas.getByText(/5 deployments completed in the last 24 hours/i),
        ).toBeVisible();
      },
      { timeout: 1500 },
    );
  },
};

export const AllVariants: Story = {
  render: () => (
    <Stack gap="6">
      {variants.map((variant) => (
        <Stack gap="2" key={variant}>
          <Text size="sm" weight="medium">
            Variant: {variant}
          </Text>
          <Tabs
            ariaLabel={`Project sections (${variant})`}
            defaultValue="overview"
            items={defaultItems.slice(0, 3)}
            variant={variant}
          />
        </Stack>
      ))}
    </Stack>
  ),
};

export const VerticalOrientation: Story = {
  render: function VerticalOrientationRender() {
    const [activeTab, setActiveTab] = useState("overview");

    return (
      <Stack gap="3">
        <Text size="sm">Selected tab: {activeTab}</Text>
        <Tabs
          ariaLabel="Vertical project sections"
          items={defaultItems}
          onChange={setActiveTab}
          orientation="vertical"
          value={activeTab}
          variant="pill"
        />
      </Stack>
    );
  },
};

export const FullWidthAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Full Width Segmented
        </Text>
        <Tabs
          ariaLabel="Full width segmented sections"
          defaultValue="deployments"
          fullWidth
          items={defaultItems.slice(0, 3)}
          variant="segmented"
        />
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Semantic Tones (Pill)
        </Text>
        {(["brand", "secondary", "accent", "success", "warning", "danger"] as const).map((tone) => (
          <Tabs
            ariaLabel={`${tone} semantic tone tabs`}
            defaultValue="overview"
            items={[
              { value: "overview", label: `${tone} Overview` },
              { value: "metrics", label: "Metrics", badge: 3 },
              { value: "alerts", label: "Alerts" },
            ]}
            key={tone}
            tone={tone}
            variant="pill"
          />
        ))}
      </Stack>
    </Stack>
  ),
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: () => (
    <VolouxProvider config={{ layout: { direction: "rtl" } }}>
      <Tabs
        ariaLabel="أقسام المشروع"
        defaultValue="overview"
        items={[
          {
            value: "overview",
            label: "نظرة عامة",
            content: (
              <Surface padding="4" tier="raised">
                <Text size="sm">حالة المشروع مستقرة عبر جميع المناطق النشطة.</Text>
              </Surface>
            ),
          },
          {
            value: "deployments",
            label: "النشر",
            badge: 4,
            content: (
              <Surface padding="4" tier="raised">
                <Text size="sm">تم إكمال ٤ عمليات نشر خلال آخر ٢٤ ساعة.</Text>
              </Surface>
            ),
          },
          {
            value: "logs",
            label: "السجلات",
            content: (
              <Surface padding="4" tier="raised">
                <Text size="sm">عرض مباشر لسجلات التطبيق المنظمة.</Text>
              </Surface>
            ),
          },
        ]}
        variant="pill"
      />
    </VolouxProvider>
  ),
};

export const DarkMode: Story = {
  render: () => (
    <VolouxProvider config={{ color: { scheme: "dark" } }}>
      <Surface padding="5" radius="lg" tier="canvas">
        <Tabs
          ariaLabel="Dark mode project sections"
          defaultValue="overview"
          items={defaultItems}
          tone="accent"
          variant="pill"
        />
      </Surface>
    </VolouxProvider>
  ),
};

export const HighContrast: Story = {
  render: () => (
    <VolouxProvider config={{ color: { scheme: "dark", contrast: "apca-strict" } }}>
      <Surface padding="5" radius="lg" tier="canvas">
        <Tabs
          ariaLabel="High contrast project sections"
          defaultValue="deployments"
          items={defaultItems}
          tone="brand"
          variant="underline"
        />
      </Surface>
    </VolouxProvider>
  ),
};
