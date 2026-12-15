import { useState } from "react";

import { MapSurface, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type MapMarker = NonNullable<ComponentProps<typeof MapSurface>["markers"]>[number];

const bayAreaMarkers: readonly MapMarker[] = [
  {
    id: "sf-hq",
    label: "San Francisco HQ",
    lat: 37.7897,
    lng: -122.4014,
    description: "Main engineering and design studio",
  },
  {
    id: "oakland-hub",
    label: "Oakland Logistics",
    lat: 37.8044,
    lng: -122.2712,
    description: "Regional distribution warehouse",
  },
  {
    id: "south-bay",
    label: "South Bay Cluster",
    lat: 37.3861,
    lng: -122.0839,
    description: "Hardware lab and QA facility",
    clusterCount: 12,
  },
];

const meta = {
  title: "Components/Media/MapSurface",
  component: MapSurface,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Interactive coordinate map viewport with zoom controls, selectable location markers, cluster badges, and accessible marker announcements.",
      },
    },
  },
  argTypes: {
    zoom: {
      control: { type: "number", min: 1, max: 18, step: 1 },
      description: "Current zoom level of the map viewport.",
      table: { category: "State" },
    },
    minZoom: {
      control: { type: "number", min: 1, max: 10, step: 1 },
      description: "Minimum zoom level allowed by map controls.",
      table: { category: "Behavior" },
    },
    maxZoom: {
      control: { type: "number", min: 10, max: 20, step: 1 },
      description: "Maximum zoom level allowed by map controls.",
      table: { category: "Behavior" },
    },
    selectedMarkerId: {
      control: "select",
      options: ["sf-hq", "oakland-hub", "south-bay"],
      description: "Identifier of the currently selected marker.",
      table: { category: "State" },
    },
    width: {
      control: { type: "number", min: 320, max: 800, step: 20 },
      description: "Viewport width in pixels.",
      table: { category: "Appearance" },
    },
    height: {
      control: { type: "number", min: 200, max: 520, step: 20 },
      description: "Viewport height in pixels.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the map region.",
      table: { category: "Accessibility" },
    },
    onSelectMarker: {
      action: "markerSelected",
      description: "Callback invoked with the selected marker ID.",
      table: { category: "Events" },
    },
    onZoomChange: {
      action: "zoomChanged",
      description: "Callback invoked with the next zoom level.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    center: { lat: 37.7749, lng: -122.4194 },
    zoom: 11,
    minZoom: 4,
    maxZoom: 18,
    markers: bayAreaMarkers,
    selectedMarkerId: "sf-hq",
    width: 600,
    height: 360,
    style: { width: "100%", maxWidth: 600 },
    ariaLabel: "Bay Area office locations map",
  },
} satisfies Meta<typeof MapSurface>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const InteractiveSelectionAndZoomDemo = () => {
  const [selectedId, setSelectedId] = useState<string | null>("sf-hq");
  const [zoom, setZoom] = useState(11);

  const activeMarker = bayAreaMarkers.find((marker) => marker.id === selectedId);

  return (
    <Stack gap="3">
      <MapSurface
        ariaLabel="Interactive Bay Area locations"
        center={{ lat: 37.7749, lng: -122.4194 }}
        height={340}
        markers={bayAreaMarkers}
        onSelectMarker={setSelectedId}
        onZoomChange={setZoom}
        selectedMarkerId={selectedId ?? undefined}
        style={{ width: "100%", maxWidth: 600 }}
        width={600}
        zoom={zoom}
      />
      <Text size="sm" tone="secondary">
        Zoom: {zoom} | Selected: {activeMarker !== undefined ? activeMarker.label : "None"}
      </Text>
    </Stack>
  );
};

export const InteractiveSelectionAndZoom: Story = {
  render: () => <InteractiveSelectionAndZoomDemo />,
};

export const EmptyMapWithoutMarkers: Story = {
  args: { markers: [], selectedMarkerId: undefined, zoom: 9, ariaLabel: "Clean regional map" },
};
