import { useState } from "react";

import { StructuralIcon } from "@voloux/primitives";
import { Breadcrumbs, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const defaultItems: ComponentProps<typeof Breadcrumbs>["items"] = [
  { id: "home", label: "Home", href: "#home", icon: <StructuralIcon name="star" size={14} /> },
  { id: "org", label: "Acme Corp", href: "#org" },
  { id: "projects", label: "Projects", href: "#projects" },
  { id: "gateway", label: "API Gateway", href: "#gateway" },
  { id: "routes", label: "Rate Limits" },
];

const meta = {
  title: "Components/Navigation/Breadcrumbs",
  component: Breadcrumbs,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Hierarchical path trail with automatic middle-segment collapsing, custom separators, and RTL support.",
      },
    },
  },
  argTypes: {
    items: { table: { disable: true } },
    separator: { table: { disable: true } },
    maxItems: {
      control: { type: "number", min: 2, max: 10 },
      description: "Maximum visible trail items before collapsing intermediate segments.",
      table: { category: "Behavior" },
    },
    itemsBeforeCollapse: {
      control: { type: "number", min: 1, max: 4 },
      description: "Number of leading segments kept visible when collapsed.",
      table: { category: "Behavior" },
    },
    itemsAfterCollapse: {
      control: { type: "number", min: 1, max: 4 },
      description: "Number of trailing segments kept visible when collapsed.",
      table: { category: "Behavior" },
    },
    dir: {
      control: "select",
      options: ["ltr", "rtl"],
      description: "Reading direction used to orient separators and item order.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the breadcrumb navigation element.",
      table: { category: "Accessibility" },
    },
    collapseLabel: {
      control: "text",
      description: "Accessible label for the ellipsis button that expands hidden items.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    items: defaultItems,
    maxItems: 5,
    itemsBeforeCollapse: 1,
    itemsAfterCollapse: 2,
    dir: "ltr",
    ariaLabel: "Breadcrumb trail",
    collapseLabel: "Show hidden path segments",
  },
} satisfies Meta<typeof Breadcrumbs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CollapsedLongTrail: Story = {
  render: function CollapsedLongTrailRender() {
    const [lastClicked, setLastClicked] = useState("None");

    const deepTrail: ComponentProps<typeof Breadcrumbs>["items"] = [
      {
        id: "root",
        label: "Workspace",
        onPress: () => {
          setLastClicked("Workspace");
        },
      },
      {
        id: "infra",
        label: "Infrastructure",
        onPress: () => {
          setLastClicked("Infrastructure");
        },
      },
      {
        id: "regions",
        label: "us-east-1",
        onPress: () => {
          setLastClicked("us-east-1");
        },
      },
      {
        id: "clusters",
        label: "prod-cluster-02",
        onPress: () => {
          setLastClicked("prod-cluster-02");
        },
      },
      {
        id: "namespaces",
        label: "payments",
        onPress: () => {
          setLastClicked("payments");
        },
      },
      { id: "pods", label: "checkout-worker-7c9d" },
    ];

    return (
      <Surface padding="4" tier="raised">
        <Stack gap="3">
          <Breadcrumbs
            items={deepTrail}
            itemsAfterCollapse={2}
            itemsBeforeCollapse={1}
            maxItems={4}
          />
          <Text size="sm">
            Click the ellipsis button to expand hidden segments. Last clicked: {lastClicked}
          </Text>
        </Stack>
      </Surface>
    );
  },
};

export const CustomSeparatorAndRtl: Story = {
  name: "Custom Separator & RTL",
  render: () => (
    <Stack gap="4">
      <Stack gap="1">
        <Text size="sm" weight="medium">
          Custom Separator (&gt;)
        </Text>
        <Breadcrumbs
          items={defaultItems.slice(0, 4)}
          separator={<span aria-hidden="true">&gt;</span>}
        />
      </Stack>

      <Stack gap="1">
        <Text size="sm" weight="medium">
          Right-to-Left Direction
        </Text>
        <Breadcrumbs
          dir="rtl"
          items={[
            { id: "home", label: "الرئيسية", href: "#home" },
            { id: "docs", label: "المستندات", href: "#docs" },
            { id: "components", label: "المكونات" },
          ]}
        />
      </Stack>
    </Stack>
  ),
};
