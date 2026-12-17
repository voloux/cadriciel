import { useState } from "react";

import { Stack, StreamingMessage, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type StreamingCitation = NonNullable<ComponentProps<typeof StreamingMessage>["citations"]>[number];
type StreamingToolCall = NonNullable<ComponentProps<typeof StreamingMessage>["toolCalls"]>[number];
type StreamingFeedback = Parameters<
  NonNullable<ComponentProps<typeof StreamingMessage>["onFeedback"]>
>[0];

const sampleCitations: readonly StreamingCitation[] = [
  {
    id: "cit-1",
    label: "1",
    title: "WCAG 2.2 Contrast Guidelines",
    url: "https://www.w3.org/TR/WCAG22/",
  },
  {
    id: "cit-2",
    label: "2",
    title: "Voloux Surface Token Spec",
    url: "https://voloux.dev/docs/tokens/surfaces",
  },
];

const sampleToolCalls: readonly StreamingToolCall[] = [
  {
    id: "tc-1",
    name: "tokens.inspectPalette",
    status: "complete",
    summary: "Verified 14 semantic surface and text pairs",
  },
  {
    id: "tc-2",
    name: "a11y.checkContrast",
    status: "complete",
    summary: "All pairs exceed 4.5:1 AA ratio",
  },
];

const meta = {
  title: "Components/Surfaces/StreamingMessage",
  component: StreamingMessage,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "AI assistant response surface supporting incremental token streaming, collapsible reasoning traces, tool-call status pills, inline citations, and feedback actions.",
      },
    },
  },
  argTypes: {
    content: {
      control: "text",
      description: "Primary markdown or plain-text response body.",
      table: { category: "Content" },
    },
    reasoning: {
      control: "text",
      description: "Optional collapsible chain-of-thought summary shown above the response.",
      table: { category: "Content" },
    },
    streaming: {
      control: "boolean",
      description: "Indicates that tokens are actively streaming and displays a live cursor.",
      table: { category: "State" },
    },
    defaultReasoningExpanded: {
      control: "boolean",
      description: "Expands the reasoning disclosure panel on initial render.",
      table: { category: "State" },
    },
    flushSize: {
      control: { type: "number", min: 1, max: 32, step: 1 },
      description: "Number of characters buffered per render flush during streaming.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the assistant message region.",
      table: { category: "Accessibility" },
    },
    onCitationClick: {
      action: "citationClicked",
      description: "Callback invoked when an inline citation chip is activated.",
      table: { category: "Events" },
    },
    onCopy: {
      action: "copied",
      description: "Callback invoked when the user copies the message body.",
      table: { category: "Events" },
    },
    onRegenerate: {
      action: "regenerated",
      description: "Callback invoked when the user requests a regenerated response.",
      table: { category: "Events" },
    },
    onFeedback: {
      action: "feedbackSubmitted",
      description: "Callback invoked when positive or negative feedback is submitted.",
      table: { category: "Events" },
    },
  },
  args: {
    content:
      "The updated dark-mode surface hierarchy passes WCAG 2.2 AA contrast across all interactive states. Raised cards now use a 6% luminance step above the base canvas, keeping secondary labels legible without harsh borders.",
    reasoning:
      "Checked base, raised, and overlay tiers against neutral and brand text tokens. Confirmed minimum 4.8:1 contrast ratio on secondary body text.",
    streaming: false,
    citations: sampleCitations,
    toolCalls: sampleToolCalls,
    defaultReasoningExpanded: false,
  },
} satisfies Meta<typeof StreamingMessage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ActiveStreamingWithRunningTool: Story = {
  args: {
    streaming: true,
    defaultReasoningExpanded: true,
    content: "Analyzing component uniformity across the Media and Surfaces domains...",
    reasoning:
      "Scanning exported prop types and checking ARIA labels for keyboard accessibility compliance.",
    toolCalls: [
      {
        id: "tc-run-1",
        name: "ast.scanExports",
        status: "complete",
        summary: "Indexed 16 components",
      },
      {
        id: "tc-run-2",
        name: "lint.verifyStories",
        status: "running",
        summary: "Checking CSF3 argTypes coverage",
      },
      {
        id: "tc-run-3",
        name: "visual.diffSnapshot",
        status: "error",
        summary: "Skipped in offline mode",
      },
    ],
  },
};

const InteractiveFeedbackAndActionsDemo = () => {
  const [lastAction, setLastAction] = useState("None");

  return (
    <Stack gap="3">
      <StreamingMessage
        citations={sampleCitations}
        content="You can combine `ChatThread`, `ChatComposer`, and `StreamingMessage` to build a complete AI assistant workspace with inline citations and tool-call telemetry."
        onCitationClick={(citation) => {
          setLastAction(`Opened citation [${citation.label}] ${citation.title ?? ""}`);
        }}
        onCopy={() => {
          setLastAction("Copied message content");
        }}
        onFeedback={(feedback: StreamingFeedback) => {
          setLastAction(`Submitted ${feedback} feedback`);
        }}
        onRegenerate={() => {
          setLastAction("Requested regeneration");
        }}
        reasoning="Synthesized composition pattern from the Surfaces domain components."
        toolCalls={sampleToolCalls}
      />
      <Text size="xs" tone="secondary">
        Last action: {lastAction}
      </Text>
    </Stack>
  );
};

export const InteractiveFeedbackAndActions: Story = {
  render: () => <InteractiveFeedbackAndActionsDemo />,
};
