import { Blockquote, Stack, VolouxProvider } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const TONES = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const meta = {
  title: "Components/Typography/Blockquote",
  component: Blockquote,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Styled semantic quotation block with an accented leading border, optional author and citation attribution, and collapsible long-form overflow.",
      },
    },
  },
  argTypes: {
    author: {
      control: "text",
      description: "Attribution name displayed beneath the quotation.",
      table: { category: "Content" },
    },
    cite: {
      control: "text",
      description: "Source title or reference URI for the quotation.",
      table: { category: "Content" },
    },
    tone: commonArgTypes.tone,
    collapsible: {
      control: "boolean",
      description: "Truncates long quotations and renders an expand/collapse toggle.",
      table: { category: "Behavior" },
    },
    collapsedLines: {
      control: { type: "number", min: 1, max: 6, step: 1 },
      description: "Maximum visible lines when collapsed.",
      table: { category: "Appearance" },
    },
    defaultExpanded: {
      control: "boolean",
      description: "Initial expansion state when collapsible is enabled.",
      table: { category: "State" },
    },
    expandLabel: {
      control: "text",
      description: "Accessible button label to expand a collapsed quote.",
      table: { category: "Content" },
    },
    collapseLabel: {
      control: "text",
      description: "Accessible button label to collapse an expanded quote.",
      table: { category: "Content" },
    },
    children: {
      control: "text",
      description: "Quotation text rendered inside the blockquote.",
      table: { category: "Content" },
    },
    style: { table: { disable: true } },
  },
  args: {
    author: "Dieter Rams",
    cite: "Ten Principles for Good Design",
    tone: "brand",
    collapsible: false,
    children:
      "Good design is as little design as possible. Less, but better — because it concentrates on the essential aspects, and the products are not burdened with non-essentials.",
  },
} satisfies Meta<typeof Blockquote>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="3">
      {TONES.map((tone) => (
        <Blockquote key={tone} tone={tone} author={`Tone: ${tone}`}>
          Callout-style quotation accented with the {tone} semantic token ramp.
        </Blockquote>
      ))}
    </Stack>
  ),
};

export const CollapsibleLongQuote: Story = {
  args: {
    tone: "info",
    author: "Architecture Review Notes",
    cite: "RFC-042 Surface Physics",
    collapsible: true,
    collapsedLines: 2,
    defaultExpanded: false,
    expandLabel: "Expand quote",
    collapseLabel: "Collapse quote",
    children:
      "Every interactive surface in Voloux derives its resting border, specular highlight, and elevation shadow from a single token graph. By avoiding ad-hoc RGBA overrides across components, teams can switch between light, dark, and high-contrast themes without visual regressions or manual QA passes.",
  },
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: () => (
    <VolouxProvider config={{ layout: { direction: "rtl" } }}>
      <div dir="rtl">
        <Stack gap="3">
          <Blockquote tone="brand" author="فريق نظام التصميم" cite="مبادئ التخطيط المنطقي">
            تتكيف الحواف المنطقية واتجاه النص تلقائياً لدعم اللغات التي تُقرأ من اليمين إلى اليسار دون
            الحاجة إلى قواعد تنسيق مخصصة.
          </Blockquote>
          <Blockquote tone="accent" author="ملاحظة تقنية">
            يظهر الشريط التمييزي على الحافة البادئة للنص في اتجاه القراءة العربي.
          </Blockquote>
        </Stack>
      </div>
    </VolouxProvider>
  ),
};
