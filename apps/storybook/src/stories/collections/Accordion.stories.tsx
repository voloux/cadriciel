import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Accordion, Button, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type AccordionItems = ComponentProps<typeof Accordion>["items"];

const faqItems: AccordionItems = [
  {
    id: "tokens",
    title: "How are design tokens structured?",
    subtitle: "Semantic layers and theme overrides",
    content: (
      <Text size="sm" tone="secondary">
        Tokens are split into primitive scales, semantic roles, and component-level recipes so light
        and dark themes switch without layout shifts.
      </Text>
    ),
  },
  {
    id: "accessibility",
    title: "What keyboard shortcuts are supported?",
    subtitle: "WAI-ARIA accordion authoring practices",
    content: (
      <Text size="sm" tone="secondary">
        Use Arrow Up and Arrow Down to move between headers, Home and End to jump to the first or
        last item, and Enter or Space to toggle panels.
      </Text>
    ),
  },
  {
    id: "motion",
    title: "How does reduced motion behave?",
    subtitle: "Respects prefers-reduced-motion",
    content: (
      <Text size="sm" tone="secondary">
        When reduced motion is enabled, spring transitions fall back to instant opacity changes
        while preserving focus management.
      </Text>
    ),
  },
  {
    id: "locked",
    title: "Enterprise Compliance Addendum",
    subtitle: "Requires organization admin role",
    disabled: true,
    content: <Text size="sm">Restricted content.</Text>,
  },
];

const meta = {
  title: "Components/Collections/Accordion",
  component: Accordion,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Vertically stacked disclosure sections supporting single- or multi-panel expansion, roving keyboard navigation, and reduced-motion transitions.",
      },
    },
  },
  argTypes: {
    multiple: {
      control: "boolean",
      description: "Allows multiple accordion panels to stay open simultaneously.",
      table: { category: "Behavior" },
    },
    collapsible: {
      control: "boolean",
      description: "Allows the currently expanded panel to collapse in single-open mode.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the accordion region.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Callback invoked with the next array of open item IDs.",
      table: { category: "Events" },
    },
    items: { table: { disable: true } },
  },
  args: {
    items: faqItems,
    multiple: false,
    collapsible: true,
    defaultOpenIds: ["tokens"],
    ariaLabel: "Frequently asked questions",
  },
} satisfies Meta<typeof Accordion>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const firstHeader = canvas.getByRole("button", { name: /How are design tokens structured\?/i });
    const secondHeader = canvas.getByRole("button", {
      name: /What keyboard shortcuts are supported\?/i,
    });

    await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
    await expect(secondHeader).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(secondHeader);
    await expect(secondHeader).toHaveAttribute("aria-expanded", "true");
    await expect(firstHeader).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(secondHeader);
    await expect(secondHeader).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(firstHeader);
    await expect(firstHeader).toHaveAttribute("aria-expanded", "true");
  },
};

export const MultipleControlled: Story = {
  render: function MultipleControlledStory() {
    const [openIds, setOpenIds] = useState<readonly string[]>(["tokens", "accessibility"]);

    return (
      <Stack gap="3" style={{ maxWidth: 560 }}>
        <Stack align="center" direction="horizontal" gap="2">
          <Button
            emphasis="outline"
            onPress={() => {
              setOpenIds(["tokens", "accessibility", "motion"]);
            }}
            size="sm"
          >
            Expand All
          </Button>
          <Button
            emphasis="ghost"
            onPress={() => {
              setOpenIds([]);
            }}
            size="sm"
          >
            Collapse All
          </Button>
          <Text size="xs" tone="secondary">
            Open: {openIds.length > 0 ? openIds.join(", ") : "None"}
          </Text>
        </Stack>
        <Accordion
          ariaLabel="Controlled multi-open accordion"
          collapsible
          items={faqItems}
          multiple
          onOpenChange={setOpenIds}
          openIds={openIds}
        />
      </Stack>
    );
  },
};

export const NonCollapsibleSingle: Story = {
  args: { multiple: false, collapsible: false, defaultOpenIds: ["accessibility"] },
};
