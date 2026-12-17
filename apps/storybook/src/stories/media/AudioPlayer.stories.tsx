import { useState } from "react";

import { AudioPlayer, Stack, Text } from "@voloux/ui";

import { sampleMedia } from "../../constants/sample_media.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const variants = ["compact", "expanded"] as const;

const sampleWaveform: readonly number[] = [
  0.22, 0.45, 0.68, 0.35, 0.82, 0.91, 0.56, 0.4, 0.74, 0.88, 0.63, 0.31, 0.49, 0.79, 0.95, 0.61,
  0.42, 0.58, 0.76, 0.33, 0.25, 0.54, 0.71, 0.44,
];

const meta = {
  title: "Components/Media/AudioPlayer",
  component: AudioPlayer,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Waveform audio player supporting compact and expanded layouts, scrubbing, playback rate selection, and controlled transport state.",
      },
    },
  },
  argTypes: {
    src: {
      control: "text",
      description: "Audio source URL or data URI.",
      table: { category: "Content" },
    },
    title: {
      control: "text",
      description: "Track or episode title displayed in the player header.",
      table: { category: "Content" },
    },
    artist: {
      control: "text",
      description: "Artist, speaker, or podcast subtitle.",
      table: { category: "Content" },
    },
    durationSec: {
      control: { type: "number", min: 10, max: 3600, step: 5 },
      description: "Total audio duration in seconds.",
      table: { category: "State" },
    },
    currentTimeSec: {
      control: { type: "number", min: 0, max: 3600, step: 1 },
      description: "Current playback position in seconds.",
      table: { category: "State" },
    },
    variant: {
      control: "select",
      options: variants,
      description: "Visual layout density of the audio player.",
      table: { category: "Appearance" },
    },
    playbackRate: {
      control: "select",
      options: [0.75, 1, 1.25, 1.5, 2],
      description: "Playback speed multiplier.",
      table: { category: "Behavior" },
    },
    onPlayChange: {
      action: "playChanged",
      description: "Callback invoked when playback starts or pauses.",
      table: { category: "Events" },
    },
    onSeek: {
      action: "seeked",
      description: "Callback invoked with the new playback time in seconds after seeking.",
      table: { category: "Events" },
    },
    onPlaybackRateChange: {
      action: "playbackRateChanged",
      description: "Callback invoked when the user cycles or selects a playback speed.",
      table: { category: "Events" },
    },
  },
  args: {
    src: sampleMedia.sampleAudio,
    title: "Weekly Design Systems Sync",
    artist: "Voloux Engineering Podcast",
    durationSec: 214,
    currentTimeSec: 64,
    waveform: sampleWaveform,
    variant: "expanded",
    playbackRate: 1,
  },
} satisfies Meta<typeof AudioPlayer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const VariantsComparison: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Compact Variant
        </Text>
        <AudioPlayer
          artist="Voice Memo"
          currentTimeSec={12}
          durationSec={48}
          src={sampleMedia.sampleAudio}
          title="Sprint Retro Note"
          variant="compact"
          waveform={sampleWaveform}
        />
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Expanded Variant
        </Text>
        <AudioPlayer
          artist="Voloux Engineering Podcast"
          currentTimeSec={64}
          durationSec={214}
          playbackRate={1.25}
          src={sampleMedia.sampleAudio}
          title="Weekly Design Systems Sync"
          variant="expanded"
          waveform={sampleWaveform}
        />
      </Stack>
    </Stack>
  ),
};

const InteractivePlaybackDemo = () => {
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(40);
  const [rate, setRate] = useState(1);

  return (
    <Stack gap="3">
      <AudioPlayer
        artist="Accessibility Office Hours"
        currentTimeSec={position}
        durationSec={180}
        onPlayChange={setPlaying}
        onPlaybackRateChange={setRate}
        onSeek={setPosition}
        playbackRate={rate}
        src={sampleMedia.sampleAudio}
        title="Episode 14: Focus Management"
        variant="expanded"
        waveform={sampleWaveform}
      />
      <Text size="xs" tone="secondary">
        {playing ? "Playing" : "Paused"} at {Math.round(position)}s ({rate}x speed)
      </Text>
    </Stack>
  );
};

export const InteractivePlayback: Story = { render: () => <InteractivePlaybackDemo /> };
