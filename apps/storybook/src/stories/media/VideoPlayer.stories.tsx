import { useState } from "react";

import { Stack, Text, VideoPlayer } from "@voloux/ui";

import { sampleMedia } from "../../constants/sample_media.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Media/VideoPlayer",
  component: VideoPlayer,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible video player with poster frames, timeline scrubbing, mute and closed-caption toggles, and playback speed controls.",
      },
    },
  },
  argTypes: {
    src: {
      control: "text",
      description: "Video media source URL or data URI.",
      table: { category: "Content" },
    },
    poster: {
      control: "text",
      description: "Poster image displayed before playback starts.",
      table: { category: "Content" },
    },
    title: {
      control: "text",
      description: "Video title shown in the player overlay and accessible metadata.",
      table: { category: "Content" },
    },
    durationSec: {
      control: { type: "number", min: 10, max: 3600, step: 10 },
      description: "Total video duration in seconds.",
      table: { category: "State" },
    },
    initialTimeSec: {
      control: { type: "number", min: 0, max: 600, step: 5 },
      description: "Initial playback timestamp in seconds.",
      table: { category: "State" },
    },
    captionsEnabled: {
      control: "boolean",
      description: "Toggles closed captions visibility.",
      table: { category: "Accessibility" },
    },
    captionText: {
      control: "text",
      description: "Caption to show right now, for an app that times its captions itself.",
      table: { category: "Accessibility" },
    },
    captionsSrc: {
      control: "text",
      description: "URL of a WebVTT file, whose captions the player shows when they are due.",
      table: { category: "Accessibility" },
    },
    playbackRate: {
      control: "select",
      options: [0.5, 1, 1.25, 1.5, 2],
      description: "Playback speed multiplier.",
      table: { category: "Behavior" },
    },
    muted: { control: "boolean", description: "Mutes audio output.", table: { category: "State" } },
    onPlayChange: {
      action: "playChanged",
      description: "Callback invoked when playback starts or pauses.",
      table: { category: "Events" },
    },
    onTimeChange: {
      action: "timeChanged",
      description: "Callback invoked when playback time advances or scrubs.",
      table: { category: "Events" },
    },
    onMuteChange: {
      action: "muteChanged",
      description: "Callback invoked when mute state toggles.",
      table: { category: "Events" },
    },
    onCaptionsChange: {
      action: "captionsChanged",
      description: "Callback invoked when closed captions are toggled.",
      table: { category: "Events" },
    },
    onPlaybackRateChange: {
      action: "playbackRateChanged",
      description: "Callback invoked when playback speed changes.",
      table: { category: "Events" },
    },
  },
  args: {
    src: sampleMedia.sampleVideo,
    poster: sampleMedia.videoPoster,
    title: "Design System Architecture Keynote",
    durationSec: 245,
    initialTimeSec: 32,
    captionsEnabled: true,
    captionText: "One set of tokens gives every product its own look.",
    playbackRate: 1,
    muted: false,
  },
} satisfies Meta<typeof VideoPlayer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MutedWithFastPlayback: Story = {
  args: {
    title: "Component Token Walkthrough",
    durationSec: 180,
    initialTimeSec: 45,
    muted: true,
    playbackRate: 1.5,
    captionsEnabled: true,
  },
};

export const CaptionsFromAFile: Story = {
  args: {
    title: "Captions From a File",
    initialTimeSec: 2,
    muted: true,
    captionText: undefined,
    captionsSrc: sampleMedia.sampleCaptions,
    captionsLabel: "English",
    captionsLang: "en",
  },
};

const ControlledPlaybackTelemetryDemo = () => {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(18);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [rate, setRate] = useState(1);

  return (
    <Stack gap="3">
      <VideoPlayer
        captionsEnabled={captions}
        durationSec={300}
        initialTimeSec={currentTime}
        muted={muted}
        onCaptionsChange={setCaptions}
        onMuteChange={setMuted}
        onPlayChange={setPlaying}
        onPlaybackRateChange={setRate}
        onTimeChange={setCurrentTime}
        playbackRate={rate}
        poster={sampleMedia.videoPoster}
        src={sampleMedia.sampleVideo}
        title="Interactive Telemetry Demo"
      />
      <Text muted size="xs">
        State: {playing ? "Playing" : "Paused"} | Time: {Math.round(currentTime)}s | Rate: {rate}x |
        Audio: {muted ? "Muted" : "Unmuted"} | Captions: {captions ? "On" : "Off"}
      </Text>
    </Stack>
  );
};

export const ControlledPlaybackTelemetry: Story = {
  render: () => <ControlledPlaybackTelemetryDemo />,
};
