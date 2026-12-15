export const commonArgTypes = {
  tone: {
    control: "select",
    options: ["neutral", "brand", "secondary", "accent", "success", "warning", "danger", "info"],
    description: "Semantic color ramp applied from the active Voloux theme.",
    table: { category: "Appearance" },
  },
  emphasis: {
    control: "select",
    options: ["solid", "soft", "outline", "ghost", "glass"],
    description: "Visual surface prominence level.",
    table: { category: "Appearance" },
  },
  size: {
    control: "inline-radio",
    options: ["sm", "md", "lg"],
    description: "Control sizing tier scaled by active density.",
    table: { category: "Appearance" },
  },
  disabled: {
    control: "boolean",
    description: "Disables user interaction and dims visual emphasis.",
    table: { category: "State" },
  },
  ariaLabel: {
    control: "text",
    description: "Accessible label announced by assistive technologies.",
    table: { category: "Accessibility" },
  },
  testId: {
    control: "text",
    description: "Stable identifier emitted as data-testid / testID.",
    table: { category: "Accessibility" },
  },
} as const;
