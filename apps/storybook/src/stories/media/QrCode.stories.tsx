import { Badge, QrCode, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;

const meta = {
  title: "Components/Media/QrCode",
  component: QrCode,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Vector QR code generator supporting ISO error-correction levels (L, M, Q, H), rounded modules, custom palettes, quiet zones, and centered brand logos.",
      },
    },
  },
  argTypes: {
    value: {
      control: "text",
      description: "Payload string encoded into the QR matrix.",
      table: { category: "Content" },
    },
    size: {
      control: { type: "number", min: 96, max: 320, step: 16 },
      description: "Rendered width and height of the QR code in pixels.",
      table: { category: "Appearance" },
    },
    errorCorrection: {
      control: "select",
      options: errorCorrectionLevels,
      description: "Reed-Solomon error correction capacity level.",
      table: { category: "Behavior" },
    },
    rounded: {
      control: "boolean",
      description: "Renders QR modules with rounded corners.",
      table: { category: "Appearance" },
    },
    foregroundColor: {
      control: "color",
      description: "Fill color applied to dark QR modules.",
      table: { category: "Appearance" },
    },
    backgroundColor: {
      control: "color",
      description: "Background fill color behind the QR code and quiet zone.",
      table: { category: "Appearance" },
    },
    quietZone: {
      control: { type: "number", min: 0, max: 16, step: 2 },
      description: "Protective margin around the matrix in modules.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label describing the QR code destination.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    value: "https://voloux.dev/docs/getting-started",
    size: 192,
    errorCorrection: "M",
    rounded: false,
    quietZone: 4,
    ariaLabel: "QR code for Voloux documentation",
  },
} satisfies Meta<typeof QrCode>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ErrorCorrectionLevels: Story = {
  render: () => (
    <Stack direction="horizontal" gap="5" wrap>
      {errorCorrectionLevels.map((level) => (
        <Stack align="center" gap="2" key={level}>
          <QrCode
            ariaLabel={`QR code with ${level} error correction`}
            errorCorrection={level}
            size={144}
            value="https://voloux.dev/verify/session-8492"
          />
          <Text size="xs" tone="secondary">
            Level {level}
          </Text>
        </Stack>
      ))}
    </Stack>
  ),
};

export const RoundedAndBranded: Story = {
  render: () => (
    <Stack direction="horizontal" gap="6" wrap>
      <Stack align="center" gap="2">
        <QrCode
          ariaLabel="Rounded branded QR code"
          backgroundColor="#f8fafc"
          errorCorrection="H"
          foregroundColor="#312e81"
          logo={<Badge tone="brand">VX</Badge>}
          rounded
          size={192}
          value="https://voloux.dev/app/invite/team-alpha"
        />
        <Text size="xs" tone="secondary">
          Rounded + Center Logo
        </Text>
      </Stack>

      <Stack align="center" gap="2">
        <QrCode
          ariaLabel="High contrast dark QR code"
          backgroundColor="#0f172a"
          errorCorrection="Q"
          foregroundColor="#f8fafc"
          quietZone={8}
          size={192}
          value="otpauth://totp/Voloux:alex@voloux.dev?secret=JBSWY3DPEHPK3PXP"
        />
        <Text size="xs" tone="secondary">
          Inverted Palette + Quiet Zone
        </Text>
      </Stack>
    </Stack>
  ),
};
