import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Stack, Text, TextField } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const emphasisOptions = ["solid", "soft", "outline", "ghost", "glass"] as const;
const sizeOptions = ["sm", "md", "lg"] as const;
const labelModeOptions = ["static", "floating"] as const;
const inputTypeOptions = ["text", "email", "password", "search", "tel", "url", "number"] as const;
const inputModeOptions = [
  "none",
  "text",
  "tel",
  "url",
  "email",
  "numeric",
  "decimal",
  "search",
] as const;

const meta = {
  title: "Components/Forms/TextField",
  component: TextField,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-line text input supporting static or floating labels, prefix/suffix affixes, inline clear button, character counter, and five surface emphases.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Controlled input text value.",
      table: { category: "Content" },
    },
    defaultValue: {
      control: "text",
      description: "Initial uncontrolled text value.",
      table: { category: "Content" },
    },
    label: {
      control: "text",
      description: "Visible label associated with the text field.",
      table: { category: "Content" },
    },
    labelMode: {
      control: "inline-radio",
      options: labelModeOptions,
      description: "Positions the label statically above or floating inside the field.",
      table: { category: "Appearance" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown when empty.",
      table: { category: "Content" },
    },
    clearable: {
      control: "boolean",
      description: "Displays a trailing clear button whenever the field has text.",
      table: { category: "Behavior" },
    },
    clearLabel: {
      control: "text",
      description: "Accessible label announced for the clear button.",
      table: { category: "Accessibility" },
    },
    maxLength: {
      control: "number",
      description: "Maximum permitted character length.",
      table: { category: "Behavior" },
    },
    showCharacterCount: {
      control: "boolean",
      description: "Displays a live character counter below the field.",
      table: { category: "Appearance" },
    },
    invalid: {
      control: "boolean",
      description: "Marks the input as failing validation.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables editing and clear actions.",
      table: { category: "State" },
    },
    readOnly: {
      control: "boolean",
      description: "Prevents editing while keeping the value selectable.",
      table: { category: "State" },
    },
    required: {
      control: "boolean",
      description: "Marks the field as required for form validation.",
      table: { category: "State" },
    },
    emphasis: {
      control: "select",
      options: emphasisOptions,
      description: "Surface visual emphasis style.",
      table: { category: "Appearance" },
    },
    size: {
      control: "inline-radio",
      options: sizeOptions,
      description: "Control height and padding density.",
      table: { category: "Appearance" },
    },
    inputType: {
      control: "select",
      options: inputTypeOptions,
      description: "Native HTML input type attribute.",
      table: { category: "Behavior" },
    },
    inputMode: {
      control: "select",
      options: inputModeOptions,
      description: "Virtual keyboard hint for touch devices.",
      table: { category: "Behavior" },
    },
    autoComplete: {
      control: "text",
      description: "Native browser autocomplete hint.",
      table: { category: "Behavior" },
    },
    autoCapitalize: {
      control: "select",
      options: ["none", "sentences", "words", "characters"],
      description: "Letters that an on-screen keyboard writes as capitals by itself.",
      table: { category: "Behavior" },
    },
    autoCorrect: {
      control: "boolean",
      description: "Lets a keyboard replace words that it takes for typing errors.",
      table: { category: "Behavior" },
    },
    spellCheck: {
      control: "boolean",
      description: "Marks unknown words.",
      table: { category: "Behavior" },
    },
    enterKeyHint: {
      control: "select",
      options: ["enter", "done", "go", "next", "previous", "search", "send"],
      description: "What the Enter key of an on-screen keyboard says.",
      table: { category: "Behavior" },
    },
    name: {
      control: "text",
      description: "Form field name attribute.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced by screen readers.",
      table: { category: "Accessibility" },
    },
    onChange: {
      action: "changed",
      description: "Callback fired whenever the input value changes.",
      table: { category: "Events" },
    },
    onClear: {
      action: "cleared",
      description: "Callback fired when the inline clear button is pressed.",
      table: { category: "Events" },
    },
    onSubmit: {
      action: "submitted",
      description: "Callback fired when the user presses Enter inside the input.",
      table: { category: "Events" },
    },
    prefix: { table: { disable: true } },
    suffix: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    label: "Full Name",
    placeholder: "Ada Lovelace",
    labelMode: "static",
    emphasis: "outline",
    size: "md",
    clearable: true,
    showCharacterCount: false,
    invalid: false,
    disabled: false,
    readOnly: false,
    required: false,
  },
} satisfies Meta<typeof TextField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SizesAndEmphases: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="3">
        {sizeOptions.map((size) => (
          <TextField
            key={size}
            size={size}
            label={`Size: ${size}`}
            placeholder={`TextField (${size})`}
          />
        ))}
      </Stack>
      <Stack gap="3">
        {emphasisOptions.map((emphasis) => (
          <TextField
            key={emphasis}
            emphasis={emphasis}
            label={`Emphasis: ${emphasis}`}
            defaultValue="Voloux Design System"
          />
        ))}
      </Stack>
    </Stack>
  ),
};

export const AffixesAndStates: Story = {
  render: () => (
    <Stack gap="4">
      <TextField
        label="Workspace URL"
        prefix={<Text>https://</Text>}
        suffix={<Text>.voloux.dev</Text>}
        defaultValue="acme"
        clearable
      />
      <TextField label="Floating Label" labelMode="floating" defaultValue="Floating value" />
      <TextField label="Invalid Field" defaultValue="invalid@" invalid required />
      <TextField label="Read-Only API Key" defaultValue="vlx_live_98a7c6d5" readOnly />
      <TextField label="Disabled Field" defaultValue="Locked value" disabled />
    </Stack>
  ),
};

function ControlledTextFieldExample() {
  const [value, setValue] = useState("voloux-ui");
  const [submitted, setSubmitted] = useState<string | null>(null);

  return (
    <Stack gap="3">
      <TextField
        label="Package Name"
        value={value}
        onChange={setValue}
        onClear={() => {
          setValue("");
        }}
        onSubmit={(nextValue) => {
          setSubmitted(nextValue);
        }}
        maxLength={32}
        showCharacterCount
        clearable
      />
      <Text>
        Current value: {value.length > 0 ? value : "(empty)"}
        {submitted !== null ? ` | Last submitted: ${submitted}` : ""}
      </Text>
    </Stack>
  );
}

export const ControlledWithCharacterCount: Story = {
  render: () => <ControlledTextFieldExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("textbox");
    await userEvent.click(input);
    await userEvent.type(input, "-next");
    await expect(input).toHaveValue("voloux-ui-next");

    const clearButton = canvas.getByRole("button", { name: "Clear input" });
    await userEvent.click(clearButton);
    await expect(input).toHaveValue("");

    await userEvent.type(input, "voloux-design");
    await expect(input).toHaveValue("voloux-design");
  },
};
