import { AvatarGroup, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type AvatarGroupItem = ComponentProps<typeof AvatarGroup>["items"][number];

const sizes = ["xs", "sm", "md", "lg", "xl", "xxl"] as const;
const shapes = ["circle", "squircle"] as const;

const makeAvatarSvg = (bgA: string, bgB: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgA}"/><stop offset="100%" stop-color="${bgB}"/></linearGradient></defs><rect width="80" height="80" fill="url(#g)"/><circle cx="40" cy="30" r="14" fill="#ffffff" fill-opacity="0.88"/><path d="M16 74c4-16 14-24 24-24s20 8 24 24" fill="#ffffff" fill-opacity="0.88"/></svg>`,
  )}`;

const teamMembers: readonly AvatarGroupItem[] = [
  {
    id: "u-1",
    name: "Elena Rostova",
    presence: "online",
    roleLabel: "Staff Engineer",
    src: makeAvatarSvg("#6366f1", "#0ea5e9"),
  },
  {
    id: "u-2",
    name: "Marcus Vance",
    presence: "busy",
    roleLabel: "Design Lead",
    src: makeAvatarSvg("#ec4899", "#f97316"),
  },
  { id: "u-3", name: "Sora Takahashi", presence: "away", roleLabel: "Product Manager" },
  {
    id: "u-4",
    name: "Nadia Al-Mansoor",
    presence: "online",
    roleLabel: "Frontend Architect",
    src: makeAvatarSvg("#10b981", "#14b8a6"),
  },
  { id: "u-5", name: "Liam O'Connor", presence: "offline", roleLabel: "QA Engineer" },
  { id: "u-6", name: "Priya Nair", presence: "online", roleLabel: "Accessibility Specialist" },
];

const meta = {
  title: "Components/Media/AvatarGroup",
  component: AvatarGroup,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Overlapping cluster of collaborator avatars with fan-apart hover parting, animated overflow popover, live presence indicators, and uniform shape and size controls.",
      },
    },
  },
  argTypes: {
    max: {
      control: { type: "number", min: 1, max: 10, step: 1 },
      description: "Maximum number of avatars shown before rendering an overflow counter.",
      table: { category: "Behavior" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Shared diameter scale applied to all avatars in the group.",
      table: { category: "Appearance" },
    },
    shape: {
      control: "select",
      options: shapes,
      description: "Shared mask geometry applied to all avatars in the group.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the collaborator group.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    items: teamMembers,
    max: 4,
    size: "md",
    shape: "circle",
    ariaLabel: "Project collaborators",
  },
} satisfies Meta<typeof AvatarGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OverflowLimits: Story = {
  render: () => (
    <Stack gap="4">
      <Stack gap="1">
        <Text size="sm" weight="medium">
          Max 3 Visible (+3 overflow)
        </Text>
        <AvatarGroup items={teamMembers} max={3} size="md" />
      </Stack>
      <Stack gap="1">
        <Text size="sm" weight="medium">
          Max 5 Visible (+1 overflow)
        </Text>
        <AvatarGroup items={teamMembers} max={5} size="md" />
      </Stack>
      <Stack gap="1">
        <Text size="sm" weight="medium">
          All Visible (no overflow)
        </Text>
        <AvatarGroup items={teamMembers} max={8} size="md" />
      </Stack>
    </Stack>
  ),
};

export const SizesAndShapes: Story = {
  render: () => (
    <Stack gap="4">
      {(["sm", "md", "lg", "xl"] as const).map((size) => (
        <Stack align="center" direction="horizontal" gap="4" key={size}>
          <Text size="xs" tone="secondary">
            {size}
          </Text>
          <AvatarGroup items={teamMembers} max={4} shape="circle" size={size} />
          <AvatarGroup items={teamMembers} max={4} shape="squircle" size={size} />
        </Stack>
      ))}
    </Stack>
  ),
};
