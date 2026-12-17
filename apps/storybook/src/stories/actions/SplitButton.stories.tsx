import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { SplitButton, Stack, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const sizes = ["xs", "sm", "md", "lg", "xl"] as const;

const defaultMenuItems: ComponentProps<typeof SplitButton>["menuItems"] = [
  { id: "squash", label: "Squash and merge" },
  { id: "rebase", label: "Rebase and merge" },
  { id: "draft", label: "Convert to draft", disabled: true },
  { id: "close", label: "Close pull request", tone: "danger" },
];

const meta = {
  title: "Components/Actions/SplitButton",
  component: SplitButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Compound action control pairing a primary default button with an adjacent dropdown menu trigger for secondary action variants.",
      },
    },
  },
  argTypes: {
    label: {
      control: "text",
      description: "Primary button label displayed on the leading segment.",
      table: { category: "Content" },
    },
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    size: {
      control: "select",
      options: sizes,
      description: "Control sizing tier scaled by active density.",
      table: { category: "Appearance" },
    },
    loading: {
      control: "boolean",
      description: "Displays a loading indicator and disables both segments.",
      table: { category: "State" },
    },
    disabled: commonArgTypes.disabled,
    menuAriaLabel: {
      control: "text",
      description: "Accessible label announced for the dropdown menu trigger.",
      table: { category: "Accessibility" },
    },
    onPress: {
      action: "primaryPressed",
      description: "Callback invoked when the primary action segment is pressed.",
      table: { category: "Events" },
    },
    onSelectMenuItem: {
      action: "menuItemSelected",
      description: "Callback invoked with the selected menu item identifier.",
      table: { category: "Events" },
    },
    menuItems: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    label: "Merge pull request",
    menuItems: defaultMenuItems,
    emphasis: "solid",
    tone: "brand",
    size: "md",
    loading: false,
    disabled: false,
    menuAriaLabel: "More merge options",
  },
} satisfies Meta<typeof SplitButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "More merge options" });
    await userEvent.click(trigger);
    const menu = await canvas.findByRole("menu");
    await waitFor(async () => {
      await expect(menu).toBeVisible();
    });
    const option = within(menu).getByRole("menuitem", { name: "Squash and merge" });
    await userEvent.click(option);
    await waitFor(async () => {
      await expect(canvas.queryByRole("menu")).toBeNull();
    });
  },
};

export const InteractiveSelection: Story = {
  render: function InteractiveSelectionRender() {
    const [lastAction, setLastAction] = useState("None yet");

    return (
      <Stack gap="4">
        <SplitButton
          emphasis="solid"
          label="Deploy to staging"
          menuItems={[
            { id: "prod", label: "Deploy to production", tone: "warning" },
            { id: "preview", label: "Create preview URL" },
            { id: "rollback", label: "Rollback previous release", tone: "danger" },
          ]}
          onPress={() => {
            setLastAction("Primary: Deploy to staging");
          }}
          onSelectMenuItem={(id) => {
            setLastAction(`Menu item: ${id}`);
          }}
          tone="brand"
        />
        <Text size="sm">Last triggered action: {lastAction}</Text>
      </Stack>
    );
  },
};

export const EmphasesAndStates: Story = {
  render: () => (
    <Stack gap="4">
      <Stack direction="horizontal" gap="3" wrap>
        <SplitButton emphasis="solid" label="Solid" menuItems={defaultMenuItems} tone="brand" />
        <SplitButton emphasis="soft" label="Soft" menuItems={defaultMenuItems} tone="secondary" />
        <SplitButton
          emphasis="outline"
          label="Outline"
          menuItems={defaultMenuItems}
          tone="neutral"
        />
      </Stack>

      <Stack direction="horizontal" gap="3" wrap>
        <SplitButton label="Loading" loading menuItems={defaultMenuItems} tone="brand" />
        <SplitButton disabled label="Disabled" menuItems={defaultMenuItems} tone="neutral" />
      </Stack>
    </Stack>
  ),
};
