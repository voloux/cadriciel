import { useState } from "react";

import {
  Badge,
  BottomSheet,
  Button,
  Card,
  ChatThread,
  Chip,
  CurrencyInput,
  DataTable,
  Drawer,
  Grid,
  Heading,
  KanbanBoard,
  Lightbox,
  MapSurface,
  NotificationCenter,
  NumberInput,
  RangeSlider,
  Rating,
  SegmentedControl,
  Sidebar,
  Slider,
  SortableList,
  SplitPane,
  Stack,
  StatCard,
  Surface,
  SwipeableRow,
  Switch,
  Tabs,
  TagInput,
  Text,
  TextArea,
  TimePicker,
  TreeView,
} from "@voloux/ui";
import { useVolouxConfig } from "@voloux/ui/surface";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type KanbanColumnList = ComponentProps<typeof KanbanBoard>["columns"];
type KanbanMoveHandler = NonNullable<ComponentProps<typeof KanbanBoard>["onMoveCard"]>;
type KanbanMoveEvent = Parameters<KanbanMoveHandler>[0];
type SortableItemList = ComponentProps<typeof SortableList>["items"];
type TreeViewNodeList = ComponentProps<typeof TreeView>["nodes"];
type TabItemList = ComponentProps<typeof Tabs>["items"];
type SidebarSectionList = ComponentProps<typeof Sidebar>["sections"];
type ChatMessageList = ComponentProps<typeof ChatThread>["messages"];
type NotificationItemList = ComponentProps<typeof NotificationCenter>["items"];
type LightboxItemList = ComponentProps<typeof Lightbox>["items"];
type MapMarkerList = NonNullable<ComponentProps<typeof MapSurface>["markers"]>;
type SegmentedControlOptionList = ComponentProps<typeof SegmentedControl>["options"];
type TimeChangeHandler = NonNullable<ComponentProps<typeof TimePicker>["onChange"]>;
type TimeValue = Parameters<TimeChangeHandler>[0];

const INITIAL_KANBAN_COLUMNS: KanbanColumnList = [
  {
    id: "backlog",
    title: "Backlog",
    wipLimit: 4,
    cards: [
      {
        id: "card-1",
        title: "Spring velocity handoff",
        description: "Carry pointer flick momentum into detent snap physics.",
        tag: "Physics",
        tone: "brand",
      },
      {
        id: "card-2",
        title: "Auto-scroll edge zones",
        description: "Smoothly scroll long boards near container boundaries.",
        tag: "DnD",
        tone: "info",
      },
    ],
  },
  {
    id: "progress",
    title: "In Progress",
    wipLimit: 3,
    cards: [
      {
        id: "card-3",
        title: "Live dimension HUD",
        description: "Display pixel/percentage readout while dragging split handles.",
        tag: "Resize",
        tone: "warning",
      },
      {
        id: "card-4",
        title: "Modifier-key scrubbing",
        description: "Support Alt fine precision and Shift coarse increments.",
        tag: "Scrub",
        tone: "accent",
      },
    ],
  },
  {
    id: "shipped",
    title: "Shipped",
    cards: [
      {
        id: "card-5",
        title: "Config Studio live axes",
        description: "Bind all four interaction sub-axes to real-time controls.",
        tag: "Studio",
        tone: "success",
      },
    ],
  },
];

const INITIAL_SORTABLE_ITEMS: SortableItemList = [
  {
    id: "priority-1",
    label: "1. Pointer capture & activation threshold",
    description: "Prevents accidental drags on subtle click jitter.",
  },
  {
    id: "priority-2",
    label: "2. Keyboard reorder fallback",
    description: "Full Space / Arrow / Escape support for accessibility.",
  },
  {
    id: "priority-3",
    label: "3. Drop preview geometry",
    description: "Switches between line, ghost, and slot indicators.",
  },
  {
    id: "priority-4",
    label: "4. Haptic & audio confirmation",
    description: "Fires subtle cues when items cross slot boundaries.",
  },
];

const INITIAL_TREE_NODES: TreeViewNodeList = [
  {
    id: "workspace",
    label: "voloux-design-system",
    children: [
      {
        id: "pkg-config",
        label: "packages/ui/src/config",
        children: [
          { id: "cfg-interaction", label: "interaction-axis-config.ts" },
          { id: "cfg-presets", label: "preset-definitions.ts" },
        ],
      },
      {
        id: "pkg-motion",
        label: "packages/ui/src/motion",
        children: [
          { id: "mot-springs", label: "spring-solver.ts" },
          { id: "mot-gestures", label: "gesture-physics.ts" },
        ],
      },
      {
        id: "pkg-ui",
        label: "packages/ui",
        children: [
          { id: "ui-dnd", label: "kanban-board.tsx" },
          { id: "ui-split", label: "split-pane.tsx" },
        ],
      },
    ],
  },
];

const LAB_TAB_ITEMS: TabItemList = [
  {
    value: "overview",
    label: "Overview",
    badge: 4,
    content: (
      <Text size="sm" muted>
        Drag handles, keyboard arrows, and global activation distance stay synchronized across tabs.
      </Text>
    ),
  },
  {
    value: "physics",
    label: "Physics",
    content: (
      <Text size="sm" muted>
        Adjust Drop Preview Style and Activation Distance in Voloux Config Studio to test live feel.
      </Text>
    ),
  },
  {
    value: "accessibility",
    label: "A11y",
    badge: "WCAG",
    content: (
      <Text size="sm" muted>
        Press Escape during any active drag operation to cancel cleanly without mutating order.
      </Text>
    ),
  },
  {
    value: "telemetry",
    label: "Telemetry",
    content: (
      <Text size="sm" muted>
        Every reorder event is echoed into the live status bar at the top of the lab.
      </Text>
    ),
  },
];

interface InteractionMetricRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly component: string;
  readonly gesture: string;
  readonly latencyMs: number;
  readonly status: string;
}

const RESIZE_TABLE_ROWS: readonly InteractionMetricRow[] = [
  {
    id: "row-1",
    component: "SplitPane",
    gesture: "Handle drag + dbl-click reset",
    latencyMs: 4,
    status: "Active",
  },
  {
    id: "row-2",
    component: "Drawer",
    gesture: "Edge resize + swipe dismiss",
    latencyMs: 6,
    status: "Active",
  },
  {
    id: "row-3",
    component: "Sidebar",
    gesture: "Rail collapse + width drag",
    latencyMs: 5,
    status: "Active",
  },
  {
    id: "row-4",
    component: "DataTable",
    gesture: "Column resize + sort + filter",
    latencyMs: 8,
    status: "Active",
  },
  {
    id: "row-5",
    component: "TextArea",
    gesture: "Vertical resize + live counts",
    latencyMs: 3,
    status: "Active",
  },
];

const RESIZE_TABLE_COLUMNS: ComponentProps<typeof DataTable<InteractionMetricRow>>["columns"] = [
  { id: "component", header: "Component", sortable: true, widthPx: 150, minWidthPx: 110 },
  { id: "gesture", header: "Interaction Model", sortable: true, widthPx: 230, minWidthPx: 150 },
  {
    id: "latencyMs",
    header: "Frame Budget (ms)",
    sortable: true,
    align: "end",
    widthPx: 140,
    minWidthPx: 100,
  },
  {
    id: "status",
    header: "Status",
    widthPx: 100,
    minWidthPx: 80,
    renderCell: (row) => <Badge tone="success">{row.status}</Badge>,
  },
];

const SIDEBAR_SECTIONS: SidebarSectionList = [
  {
    id: "workspace",
    title: "Workspace",
    items: [
      { id: "canvas", label: "Canvas Layout", badge: "Live" },
      { id: "inspectors", label: "Resize Inspectors", badge: 3 },
      { id: "grid-snap", label: "Snap Grid Rules" },
    ],
  },
  {
    id: "presets",
    title: "Profiles",
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: "desktop-dense", label: "Desktop Dense" },
      { id: "touch-spacious", label: "Touch Spacious" },
    ],
  },
];

interface SwipeInboxItem {
  readonly id: string;
  readonly sender: string;
  readonly subject: string;
  readonly preview: string;
  readonly time: string;
}

const INITIAL_SWIPE_ITEMS: readonly SwipeInboxItem[] = [
  {
    id: "mail-1",
    sender: "Maya Lin",
    subject: "Gesture threshold calibration",
    preview: "Swipe right to pin or swipe left to archive this thread.",
    time: "2m",
  },
  {
    id: "mail-2",
    sender: "Devon Brooks",
    subject: "BottomSheet detent springs",
    preview: "Tested 0.35 / 0.65 / 0.92 detents across mobile viewports.",
    time: "18m",
  },
  {
    id: "mail-3",
    sender: "Sora Takahashi",
    subject: "Lightbox pinch & wheel zoom",
    preview: "Double-tap cleanly toggles between 1x fit and 2x detail inspection.",
    time: "1h",
  },
];

const INITIAL_CHAT_MESSAGES: ChatMessageList = [
  {
    id: "msg-1",
    senderId: "maya",
    senderName: "Maya Lin",
    avatarText: "ML",
    body: "Try replying to any message or adjusting swipeThresholdPx in Config Studio.",
    timestamp: "10:14 AM",
    dateLabel: "Today",
  },
  {
    id: "msg-2",
    senderId: "me",
    senderName: "You",
    avatarText: "YO",
    isCurrentUser: true,
    status: "read",
    body: "Swipe thresholds and double-tap windows update immediately across the thread.",
    timestamp: "10:15 AM",
  },
  {
    id: "msg-3",
    senderId: "devon",
    senderName: "Devon Brooks",
    avatarText: "DB",
    body: "Rubber-band physics feels great when paired with the fluid motion profile.",
    timestamp: "10:17 AM",
  },
];

const INITIAL_NOTIFICATIONS: NotificationItemList = [
  {
    id: "notif-1",
    title: "Design tokens compiled",
    description: "All 16 presets passed WCAG AA and APCA contrast verification.",
    category: "System",
    timestamp: "Just now",
    read: false,
    tone: "success",
  },
  {
    id: "notif-2",
    title: "Gesture velocity updated",
    description: "Swipe velocity target calibrated to 520 px/s.",
    category: "Interactions",
    timestamp: "12m ago",
    read: false,
    tone: "brand",
  },
  {
    id: "notif-3",
    title: "Storybook coverage verified",
    description: "All 125 component stories and overview labs indexed cleanly.",
    category: "QA",
    timestamp: "1h ago",
    read: true,
    tone: "info",
  },
];

function createArtworkDataUri(
  title: string,
  subtitle: string,
  startColor: string,
  endColor: string,
): string {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600">',
    "<defs>",
    '<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">',
    `<stop offset="0%" stop-color="${startColor}" />`,
    `<stop offset="100%" stop-color="${endColor}" />`,
    "</linearGradient>",
    "</defs>",
    '<rect width="960" height="600" rx="24" fill="url(#bg)" />',
    '<circle cx="760" cy="140" r="140" fill="rgba(255,255,255,0.16)" />',
    '<circle cx="210" cy="480" r="190" fill="rgba(255,255,255,0.12)" />',
    `<text x="64" y="290" fill="#ffffff" font-family="system-ui, sans-serif" font-size="48" font-weight="700">${title}</text>`,
    `<text x="64" y="346" fill="rgba(255,255,255,0.88)" font-family="system-ui, sans-serif" font-size="24">${subtitle}</text>`,
    "</svg>",
  ].join("");
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const LIGHTBOX_ITEMS: LightboxItemList = [
  {
    id: "slide-1",
    src: createArtworkDataUri(
      "Liquid Glass Optics",
      "Pinch, scroll-wheel, or double-tap to inspect specular detail",
      "#2563EB",
      "#0F172A",
    ),
    alt: "Liquid Glass Optics visual plate",
    caption: "Plate 1 — Optical refraction and specular rim study",
  },
  {
    id: "slide-2",
    src: createArtworkDataUri(
      "Gesture Physics",
      "Velocity-projected springs with smooth rubber-band boundaries",
      "#7C3AED",
      "#1E1B4B",
    ),
    alt: "Gesture Physics visual plate",
    caption: "Plate 2 — Multi-touch pinch and pan viewport",
  },
  {
    id: "slide-3",
    src: createArtworkDataUri(
      "Tactile Scrubbing",
      "Fine (Alt) and coarse (Shift) pointer precision scaling",
      "#059669",
      "#064E3B",
    ),
    alt: "Tactile Scrubbing visual plate",
    caption: "Plate 3 — Direct manipulation control ergonomics",
  },
];

const MAP_MARKERS: MapMarkerList = [
  {
    id: "sf",
    label: "San Francisco Studio",
    lat: 37.7749,
    lng: -122.4194,
    description: "Primary design systems lab",
  },
  {
    id: "oak",
    label: "Oakland Hardware Lab",
    lat: 37.8044,
    lng: -122.2712,
    description: "Haptics & touch telemetry",
  },
  {
    id: "sj",
    label: "San Jose Testbed",
    lat: 37.3382,
    lng: -121.8863,
    description: "Cross-platform verification",
  },
];

const SCRUB_MODE_OPTIONS: SegmentedControlOptionList = [
  { value: "fine", label: "Fine (Alt)" },
  { value: "standard", label: "Standard" },
  { value: "coarse", label: "Coarse (Shift)" },
];

const SPARKLINE_SERIES: readonly number[] = [42, 48, 46, 55, 61, 58, 69, 74, 72, 84, 89, 94];

function moveKanbanCard(columns: KanbanColumnList, event: KanbanMoveEvent): KanbanColumnList {
  const sourceCol = columns.find((col) => col.id === event.fromColumnId);
  if (sourceCol === undefined) {
    return columns;
  }
  const movedCard = sourceCol.cards.find((card) => card.id === event.cardId);
  if (movedCard === undefined) {
    return columns;
  }
  return columns.map((col) => {
    if (col.id === event.fromColumnId && col.id === event.toColumnId) {
      const remaining = col.cards.filter((card) => card.id !== event.cardId);
      const insertAt = Math.max(0, Math.min(remaining.length, event.toIndex));
      return {
        ...col,
        cards: [...remaining.slice(0, insertAt), movedCard, ...remaining.slice(insertAt)],
      };
    }
    if (col.id === event.fromColumnId) {
      return { ...col, cards: col.cards.filter((card) => card.id !== event.cardId) };
    }
    if (col.id === event.toColumnId) {
      const insertAt = Math.max(0, Math.min(col.cards.length, event.toIndex));
      return {
        ...col,
        cards: [...col.cards.slice(0, insertAt), movedCard, ...col.cards.slice(insertAt)],
      };
    }
    return col;
  });
}

function DragAndDropShowcaseView(): ReactElement {
  const config = useVolouxConfig();
  const dnd = config.interaction.dragAndDrop;

  const [columns, setColumns] = useState<KanbanColumnList>(INITIAL_KANBAN_COLUMNS);
  const [sortableItems, setSortableItems] = useState<SortableItemList>(INITIAL_SORTABLE_ITEMS);
  const [selectedTreeIds, setSelectedTreeIds] = useState<readonly string[]>(["cfg-interaction"]);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [tags, setTags] = useState<readonly string[]>([
    "drag-and-drop",
    "keyboard-safe",
    "auto-scroll",
    "voloux-v1",
  ]);
  const [lastAction, setLastAction] = useState<string>(
    "Ready — drag a Kanban card, reorder a list item, or edit tags.",
  );

  return (
    <div style={{ padding: 24, maxWidth: 1280, margin: "0 auto" }}>
      <Stack direction="vertical" gap="lg">
        <Surface padding="lg" emphasis="soft">
          <Stack direction="vertical" gap="sm">
            <Stack direction="horizontal" justify="between" align="center" wrap>
              <Stack direction="vertical" gap="xs">
                <Heading level={2}>Drag & Drop Showcase</Heading>
                <Text size="sm" muted>
                  Interactive KanbanBoard, SortableList, TreeView, Tabs, and TagInput bound to
                  global <code>config.interaction.dragAndDrop</code> tokens. Open Voloux Config
                  Studio → Motion & Input to tune thresholds live.
                </Text>
              </Stack>
              <Button
                emphasis="outline"
                size="sm"
                onPress={() => {
                  setColumns(INITIAL_KANBAN_COLUMNS);
                  setSortableItems(INITIAL_SORTABLE_ITEMS);
                  setTags(["drag-and-drop", "keyboard-safe", "auto-scroll", "voloux-v1"]);
                  setLastAction("Reset all Drag & Drop demos to initial state.");
                }}
              >
                Reset Demo
              </Button>
            </Stack>

            <Stack direction="horizontal" gap="xs" wrap>
              <Chip
                label={`enabled: ${String(dnd.enabled)}`}
                tone={dnd.enabled ? "success" : "danger"}
              />
              <Chip label={`activationDistance: ${dnd.activationDistancePx}px`} tone="brand" />
              <Chip label={`dropPreviewStyle: ${dnd.dropPreviewStyle}`} tone="info" />
              <Chip label={`touchLongPress: ${String(dnd.touchLongPressToDrag)}`} tone="neutral" />
              <Chip label={`autoScrollEdge: ${dnd.autoScrollEdgePx}px`} tone="neutral" />
            </Stack>

            <Surface padding="sm" emphasis="outline">
              <Text size="xs" muted>
                <strong>Live Action Log:</strong> {lastAction}
              </Text>
            </Surface>
          </Stack>
        </Surface>

        <Card header={<Heading level={4}>KanbanBoard (Cross-Column Drag & Escape Cancel)</Heading>}>
          <KanbanBoard
            columns={columns}
            ariaLabel="Interaction lab Kanban board"
            onMoveCard={(event) => {
              setColumns((prev) => moveKanbanCard(prev, event));
              setLastAction(
                `Moved card "${event.cardId}" from "${event.fromColumnId}" to "${event.toColumnId}" at index ${event.toIndex}.`,
              );
            }}
          />
        </Card>

        <Grid columns={2} gap="lg">
          <Card header={<Heading level={4}>SortableList (Reorderable Priority Queue)</Heading>}>
            <SortableList
              items={sortableItems}
              ariaLabel="Sortable interaction priorities"
              onReorder={(nextItems, fromIndex, toIndex) => {
                setSortableItems(nextItems);
                setLastAction(`Reordered SortableList item from index ${fromIndex} to ${toIndex}.`);
              }}
            />
          </Card>

          <Card header={<Heading level={4}>TreeView (Hierarchical Workspace)</Heading>}>
            <TreeView
              nodes={INITIAL_TREE_NODES}
              selectedIds={selectedTreeIds}
              selectable
              defaultExpandedIds={["workspace", "pkg-config", "pkg-motion", "pkg-ui"]}
              showIndentGuides
              ariaLabel="Workspace file tree"
              onSelect={(nextIds, nodeId) => {
                setSelectedTreeIds(nextIds);
                setLastAction(`Selected TreeView node "${nodeId}".`);
              }}
            />
          </Card>
        </Grid>

        <Grid columns={2} gap="lg">
          <Card header={<Heading level={4}>Tabs (Workspace Panels)</Heading>}>
            <Tabs
              items={LAB_TAB_ITEMS}
              value={activeTab}
              onChange={(nextTab) => {
                setActiveTab(nextTab);
                setLastAction(`Switched active tab to "${nextTab}".`);
              }}
              ariaLabel="Drag and drop showcase tabs"
            />
          </Card>

          <Card header={<Heading level={4}>TagInput (Interactive Release Tags)</Heading>}>
            <Stack direction="vertical" gap="sm">
              <TagInput
                tags={tags}
                placeholder="Type a tag and press Enter..."
                ariaLabel="Release tags"
                onChange={(nextTags) => {
                  setTags(nextTags);
                  setLastAction(`Updated tags (${nextTags.length} active): ${nextTags.join(", ")}`);
                }}
              />
              <Text size="xs" muted>
                Active tags: {tags.length} — press Enter or comma to append, Backspace to remove.
              </Text>
            </Stack>
          </Card>
        </Grid>
      </Stack>
    </div>
  );
}

function ResizingShowcaseView(): ReactElement {
  const config = useVolouxConfig();
  const resizing = config.interaction.resizing;

  const [splitRatio, setSplitRatio] = useState<number>(0.42);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [activeNavId, setActiveNavId] = useState<string>("canvas");
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>(
    "Drag the SplitPane divider, open the resizable Drawer, collapse or expand the Sidebar, or resize columns inside DataTable.",
  );
  const [lastResizeEvent, setLastResizeEvent] = useState<string>(
    "Ready — drag any resize handle to inspect live dimension updates.",
  );

  return (
    <div style={{ padding: 24, maxWidth: 1280, margin: "0 auto" }}>
      <Stack direction="vertical" gap="lg">
        <Surface padding="lg" emphasis="soft">
          <Stack direction="vertical" gap="sm">
            <Stack direction="horizontal" justify="between" align="center" wrap>
              <Stack direction="vertical" gap="xs">
                <Heading level={2}>Resizing Showcase</Heading>
                <Text size="sm" muted>
                  Interactive SplitPane, Sidebar, resizable Drawer, TextArea, and DataTable wired to{" "}
                  <code>config.interaction.resizing</code>.
                </Text>
              </Stack>
              <Stack direction="horizontal" gap="sm">
                <Button
                  emphasis="solid"
                  size="sm"
                  onPress={() => {
                    setDrawerOpen(true);
                    setLastResizeEvent("Opened edge-resizable Drawer.");
                  }}
                >
                  Open Resizable Drawer
                </Button>
                <Button
                  emphasis="outline"
                  size="sm"
                  onPress={() => {
                    setSplitRatio(0.42);
                    setSidebarCollapsed(false);
                    setLastResizeEvent("Reset SplitPane ratio and Sidebar state.");
                  }}
                >
                  Reset Layout
                </Button>
              </Stack>
            </Stack>

            <Stack direction="horizontal" gap="xs" wrap>
              <Chip
                label={`enabled: ${String(resizing.enabled)}`}
                tone={resizing.enabled ? "success" : "danger"}
              />
              <Chip label={`handleHitWidth: ${resizing.handleHitWidthPx}px`} tone="brand" />
              <Chip
                label={`snapToGrid: ${resizing.snapToGridPx === 0 ? "free (0px)" : `${resizing.snapToGridPx}px`}`}
                tone="info"
              />
              <Chip
                label={`doubleClickReset: ${String(resizing.doubleClickReset)}`}
                tone="neutral"
              />
              <Chip
                label={`showDimensionHud: ${String(resizing.showDimensionHud)}`}
                tone="neutral"
              />
            </Stack>

            <Surface padding="sm" emphasis="outline">
              <Text size="xs" muted>
                <strong>Live Resize Log:</strong> {lastResizeEvent}
              </Text>
            </Surface>
          </Stack>
        </Surface>

        <Card
          header={
            <Stack direction="horizontal" justify="between" align="center">
              <Heading level={4}>SplitPane (Live Ratio & Double-Click Reset)</Heading>
              <Badge tone="brand">{`${Math.round(splitRatio * 100)}% / ${Math.round((1 - splitRatio) * 100)}%`}</Badge>
            </Stack>
          }
        >
          <div style={{ height: 260 }}>
            <SplitPane
              orientation="horizontal"
              ratio={splitRatio}
              minRatio={0.2}
              maxRatio={0.8}
              handleLabel="Resize workspace split pane"
              onRatioChange={(nextRatio) => {
                setSplitRatio(nextRatio);
                setLastResizeEvent(
                  `SplitPane ratio updated to ${Math.round(nextRatio * 100)}% / ${Math.round((1 - nextRatio) * 100)}%.`,
                );
              }}
              primary={
                <Surface padding="md" emphasis="soft" style={{ height: "100%" }}>
                  <Stack direction="vertical" gap="xs">
                    <Heading level={5}>Primary Pane</Heading>
                    <Text size="sm" muted>
                      Share: <strong>{Math.round(splitRatio * 100)}%</strong>. Drag the divider or
                      use Left/Right Arrow keys when focused.
                    </Text>
                  </Stack>
                </Surface>
              }
              secondary={
                <Surface padding="md" emphasis="outline" style={{ height: "100%" }}>
                  <Stack direction="vertical" gap="xs">
                    <Heading level={5}>Secondary Inspector</Heading>
                    <Text size="sm" muted>
                      Share: <strong>{Math.round((1 - splitRatio) * 100)}%</strong>. Double-click
                      the handle to reset when <code>doubleClickReset</code> is enabled.
                    </Text>
                  </Stack>
                </Surface>
              }
            />
          </div>
        </Card>

        <Grid columns={2} gap="lg">
          <Card header={<Heading level={4}>Sidebar (Collapsible Navigation Rail)</Heading>}>
            <div style={{ display: "flex", minHeight: 280, gap: 16 }}>
              <Sidebar
                sections={SIDEBAR_SECTIONS}
                activeId={activeNavId}
                collapsed={sidebarCollapsed}
                showCollapseToggle
                header={<Text weight="semibold">Voloux Lab</Text>}
                onSelect={(id) => {
                  setActiveNavId(id);
                  setLastResizeEvent(`Selected Sidebar destination "${id}".`);
                }}
                onCollapsedChange={(nextCollapsed) => {
                  setSidebarCollapsed(nextCollapsed);
                  setLastResizeEvent(
                    nextCollapsed ? "Collapsed Sidebar to rail width." : "Expanded Sidebar.",
                  );
                }}
              />
              <Surface padding="md" emphasis="soft" style={{ flex: 1 }}>
                <Stack direction="vertical" gap="xs">
                  <Heading level={5}>Active Section: {activeNavId}</Heading>
                  <Text size="sm" muted>
                    Toggle the rail or open the resizable Drawer from the header bar to test
                    edge-drag resizing with live width updates.
                  </Text>
                </Stack>
              </Surface>
            </div>
          </Card>

          <Card header={<Heading level={4}>TextArea (Resize & Character/Word Telemetry)</Heading>}>
            <TextArea
              label="Interaction Notes"
              value={notes}
              onChange={(nextValue) => {
                setNotes(nextValue);
              }}
              rows={6}
              maxLength={400}
              countMode="both"
              placeholder="Write resize or layout notes..."
            />
          </Card>
        </Grid>

        <Card header={<Heading level={4}>DataTable (Column Layout, Sort & Filter)</Heading>}>
          <DataTable
            columns={RESIZE_TABLE_COLUMNS}
            rows={RESIZE_TABLE_ROWS}
            getRowId={(row) => row.id}
            selectable
            filterable
            filterPlaceholder="Filter interaction components..."
            ariaLabel="Resizing interaction telemetry table"
          />
        </Card>

        <Drawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          side="end"
          size="md"
          title="Resizable Inspector Drawer"
          description="Honors global config.interaction.resizing handle width, snap grid, and double-click reset."
        >
          <Stack direction="vertical" gap="md">
            <Badge tone="brand">
              Snap Grid: {resizing.snapToGridPx === 0 ? "Free" : `${resizing.snapToGridPx}px`}
            </Badge>
            <Text size="sm" muted>
              This drawer honors <code>config.interaction.resizing</code> handle hit width, snap
              grid, and double-click reset settings.
            </Text>
            <Button
              emphasis="outline"
              onPress={() => {
                setDrawerOpen(false);
              }}
            >
              Close Drawer
            </Button>
          </Stack>
        </Drawer>
      </Stack>
    </div>
  );
}

function MobileGesturesShowcaseView(): ReactElement {
  const config = useVolouxConfig();
  const gestures = config.interaction.gestures;

  const [swipeItems, setSwipeItems] = useState<readonly SwipeInboxItem[]>(INITIAL_SWIPE_ITEMS);
  const [replyTarget, setReplyTarget] = useState<string | undefined>(undefined);
  const [notifications, setNotifications] = useState<NotificationItemList>(INITIAL_NOTIFICATIONS);
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [detentIndex, setDetentIndex] = useState<number>(1);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const [mapZoom, setMapZoom] = useState<number>(11);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | undefined>("sf");
  const [lastGesture, setLastGesture] = useState<string>(
    "Ready — swipe a row, open the BottomSheet or Lightbox, or pan/zoom the MapSurface.",
  );

  return (
    <div style={{ padding: 24, maxWidth: 1280, margin: "0 auto" }}>
      <Stack direction="vertical" gap="lg">
        <Surface padding="lg" emphasis="soft">
          <Stack direction="vertical" gap="sm">
            <Stack direction="horizontal" justify="between" align="center" wrap>
              <Stack direction="vertical" gap="xs">
                <Heading level={2}>Mobile Gestures Showcase</Heading>
                <Text size="sm" muted>
                  Interactive SwipeableRow, ChatThread, NotificationCenter, BottomSheet, Lightbox,
                  and MapSurface governed by <code>config.interaction.gestures</code>.
                </Text>
              </Stack>
              <Stack direction="horizontal" gap="sm">
                <Button
                  emphasis="solid"
                  size="sm"
                  onPress={() => {
                    setSheetOpen(true);
                    setLastGesture("Opened multi-detent BottomSheet.");
                  }}
                >
                  Open BottomSheet
                </Button>
                <Button
                  emphasis="soft"
                  size="sm"
                  onPress={() => {
                    setLightboxOpen(true);
                    setLastGesture("Opened pinch/wheel-zoom Lightbox.");
                  }}
                >
                  Open Lightbox
                </Button>
                <Button
                  emphasis="outline"
                  size="sm"
                  onPress={() => {
                    setSwipeItems(INITIAL_SWIPE_ITEMS);
                    setNotifications(INITIAL_NOTIFICATIONS);
                    setReplyTarget(undefined);
                    setMapZoom(11);
                    setSelectedMarkerId("sf");
                    setLastGesture("Reset all gesture demos.");
                  }}
                >
                  Reset Demos
                </Button>
              </Stack>
            </Stack>

            <Stack direction="horizontal" gap="xs" wrap>
              <Chip
                label={`enabled: ${String(gestures.enabled)}`}
                tone={gestures.enabled ? "success" : "danger"}
              />
              <Chip label={`swipeThreshold: ${gestures.swipeThresholdPx}px`} tone="brand" />
              <Chip label={`swipeVelocity: ${gestures.swipeVelocityPxPerSec}px/s`} tone="info" />
              <Chip label={`longPress: ${gestures.longPressDelayMs}ms`} tone="neutral" />
              <Chip label={`doubleTap: ${gestures.doubleTapWindowMs}ms`} tone="neutral" />
              <Chip label={`pinchZoom: ${String(gestures.pinchZoom)}`} tone="neutral" />
              <Chip label={`rubberBand: ${String(gestures.rubberBand)}`} tone="neutral" />
              <Chip label={`pullToRefresh: ${String(gestures.pullToRefresh)}`} tone="neutral" />
            </Stack>

            <Surface padding="sm" emphasis="outline">
              <Text size="xs" muted>
                <strong>Live Gesture Log:</strong> {lastGesture}
              </Text>
            </Surface>
          </Stack>
        </Surface>

        <Grid columns={2} gap="lg">
          <Card header={<Heading level={4}>SwipeableRow (Leading & Trailing Actions)</Heading>}>
            <Stack direction="vertical" gap="sm">
              {swipeItems.length === 0 ? (
                <Surface padding="md" emphasis="soft">
                  <Stack direction="horizontal" justify="between" align="center">
                    <Text size="sm" muted>
                      All swipe items cleared.
                    </Text>
                    <Button
                      size="sm"
                      emphasis="outline"
                      onPress={() => {
                        setSwipeItems(INITIAL_SWIPE_ITEMS);
                        setLastGesture("Restored swipeable inbox rows.");
                      }}
                    >
                      Restore Rows
                    </Button>
                  </Stack>
                </Surface>
              ) : (
                swipeItems.map((item) => (
                  <SwipeableRow
                    key={item.id}
                    thresholdPx={gestures.swipeThresholdPx}
                    velocityThreshold={gestures.swipeVelocityPxPerSec}
                    leadingActions={[
                      {
                        id: "pin",
                        label: "Pin",
                        tone: "brand",
                        onAction: () => {
                          setLastGesture(`Pinned message "${item.subject}" via swipe.`);
                        },
                      },
                    ]}
                    trailingActions={[
                      {
                        id: "archive",
                        label: "Archive",
                        tone: "danger",
                        onAction: () => {
                          setSwipeItems((prev) => prev.filter((entry) => entry.id !== item.id));
                          setLastGesture(`Archived "${item.subject}" via swipe.`);
                        },
                      },
                    ]}
                    onSwipeCommit={(direction) => {
                      setLastGesture(`Committed ${direction} swipe on "${item.subject}".`);
                    }}
                  >
                    <Surface padding="md" emphasis="outline">
                      <Stack direction="horizontal" justify="between" align="center">
                        <Stack direction="vertical" gap="xs">
                          <Text weight="semibold" size="sm">
                            {item.sender} — {item.subject}
                          </Text>
                          <Text size="xs" muted>
                            {item.preview}
                          </Text>
                        </Stack>
                        <Badge tone="neutral">{item.time}</Badge>
                      </Stack>
                    </Surface>
                  </SwipeableRow>
                ))
              )}
            </Stack>
          </Card>

          <Card header={<Heading level={4}>ChatThread (Swipe-to-Reply & Quick React)</Heading>}>
            <Stack direction="vertical" gap="sm">
              {replyTarget !== undefined ? (
                <Surface padding="xs" emphasis="soft">
                  <Stack direction="horizontal" justify="between" align="center">
                    <Text size="xs">Replying to: {replyTarget}</Text>
                    <Button
                      size="sm"
                      emphasis="ghost"
                      onPress={() => {
                        setReplyTarget(undefined);
                      }}
                    >
                      Clear
                    </Button>
                  </Stack>
                </Surface>
              ) : undefined}
              <ChatThread
                messages={INITIAL_CHAT_MESSAGES}
                currentUserId="me"
                typingUsers={["Maya Lin"]}
                onReply={(message) => {
                  setReplyTarget(`${message.senderName}: "${message.body}"`);
                  setLastGesture(`Triggered reply to ${message.senderName}.`);
                }}
              />
            </Stack>
          </Card>
        </Grid>

        <Grid columns={2} gap="lg">
          <Card header={<Heading level={4}>NotificationCenter (Archive & Refresh)</Heading>}>
            <NotificationCenter
              items={notifications}
              title="Activity Feed"
              onMarkRead={(id) => {
                setNotifications((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
                );
                setLastGesture(`Marked notification "${id}" as read.`);
              }}
              onMarkAllRead={() => {
                setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
                setLastGesture("Marked all notifications as read.");
              }}
              onArchive={(id) => {
                setNotifications((prev) => prev.filter((item) => item.id !== id));
                setLastGesture(`Archived notification "${id}".`);
              }}
              onSelect={(item) => {
                setLastGesture(`Inspected notification "${item.title}".`);
              }}
            />
          </Card>

          <Card header={<Heading level={4}>MapSurface (Pan, Zoom & Marker Selection)</Heading>}>
            <Stack direction="vertical" gap="sm">
              <Stack direction="horizontal" justify="between" align="center">
                <Text size="xs" muted>
                  Zoom: <strong>{mapZoom}x</strong> · Selected:{" "}
                  <strong>{selectedMarkerId ?? "none"}</strong>
                </Text>
                <Badge tone="info">Bay Area Lab Network</Badge>
              </Stack>
              <MapSurface
                center={{ lat: 37.7749, lng: -122.4194 }}
                zoom={mapZoom}
                minZoom={8}
                maxZoom={16}
                markers={MAP_MARKERS}
                selectedMarkerId={selectedMarkerId}
                height={280}
                onZoomChange={(nextZoom) => {
                  setMapZoom(nextZoom);
                  setLastGesture(`MapSurface zoom changed to ${nextZoom}x.`);
                }}
                onSelectMarker={(markerId) => {
                  setSelectedMarkerId(markerId ?? undefined);
                  setLastGesture(
                    markerId === null
                      ? "Cleared MapSurface marker selection."
                      : `Selected MapSurface marker "${markerId}".`,
                  );
                }}
              />
            </Stack>
          </Card>
        </Grid>

        <BottomSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          detents={[0.35, 0.65, 0.92]}
          initialDetentIndex={detentIndex}
          onDetentChange={(nextIndex) => {
            setDetentIndex(nextIndex);
            setLastGesture(`BottomSheet snapped to detent index ${nextIndex}.`);
          }}
          title="Multi-Detent BottomSheet"
          description="Drag the sheet handle vertically to test velocity snap and rubber-band bounds."
        >
          <Stack direction="vertical" gap="md">
            <Badge tone="brand">Active Detent Index: {detentIndex}</Badge>
            <Text size="sm" muted>
              Detents are configured at 35%, 65%, and 92% viewport height. Swipe down swiftly to
              dismiss.
            </Text>
            <Button
              emphasis="outline"
              onPress={() => {
                setSheetOpen(false);
              }}
            >
              Close BottomSheet
            </Button>
          </Stack>
        </BottomSheet>

        <Lightbox
          open={lightboxOpen}
          onOpenChange={setLightboxOpen}
          items={LIGHTBOX_ITEMS}
          index={lightboxIndex}
          onIndexChange={(nextIndex) => {
            setLightboxIndex(nextIndex);
            setLastGesture(`Lightbox navigated to plate ${nextIndex + 1}.`);
          }}
          showThumbnails
          ariaLabel="Advanced interactions lightbox"
        />
      </Stack>
    </div>
  );
}

function ScrubbingAndTactileShowcaseView(): ReactElement {
  const config = useVolouxConfig();
  const scrubbing = config.interaction.scrubbing;
  const haptics = config.interaction.haptics;
  const audio = config.interaction.audio;

  const [numberVal, setNumberVal] = useState<number>(128);
  const [currencyMinorUnits, setCurrencyMinorUnits] = useState<number>(48_500);
  const [currencyCode, setCurrencyCode] = useState<string>("USD");
  const [tactileEnabled, setTactileEnabled] = useState<boolean>(true);
  const [autoSnapEnabled, setAutoSnapEnabled] = useState<boolean>(false);
  const [sliderVal, setSliderVal] = useState<number>(64);
  const [rangeVal, setRangeVal] = useState<readonly [number, number]>([220, 740]);
  const [ratingVal, setRatingVal] = useState<number>(4.5);
  const [scrubMode, setScrubMode] = useState<string>("standard");
  const [timeVal, setTimeVal] = useState<TimeValue>({ hours: 14, minutes: 30, seconds: 0 });
  const [lastTactile, setLastTactile] = useState<string>(
    "Ready — scrub numeric controls, drag toggles, or pan the RangeSlider bar.",
  );

  return (
    <div style={{ padding: 24, maxWidth: 1280, margin: "0 auto" }}>
      <Stack direction="vertical" gap="lg">
        <Surface padding="lg" emphasis="soft">
          <Stack direction="vertical" gap="sm">
            <Stack direction="horizontal" justify="between" align="center" wrap>
              <Stack direction="vertical" gap="xs">
                <Heading level={2}>Scrubbing & Tactile Showcase</Heading>
                <Text size="sm" muted>
                  Direct-manipulation NumberInput, CurrencyInput, Switch, Slider, RangeSlider,
                  Rating, SegmentedControl, TimePicker, and StatCard wired to <code>scrubbing</code>
                  , <code>haptics</code>, and <code>audio</code> axes.
                </Text>
              </Stack>
              <Button
                emphasis="outline"
                size="sm"
                onPress={() => {
                  setNumberVal(128);
                  setCurrencyMinorUnits(48_500);
                  setCurrencyCode("USD");
                  setTactileEnabled(true);
                  setAutoSnapEnabled(false);
                  setSliderVal(64);
                  setRangeVal([220, 740]);
                  setRatingVal(4.5);
                  setScrubMode("standard");
                  setTimeVal({ hours: 14, minutes: 30, seconds: 0 });
                  setLastTactile("Reset all scrubbing & tactile controls.");
                }}
              >
                Reset Controls
              </Button>
            </Stack>

            <Stack direction="horizontal" gap="xs" wrap>
              <Chip
                label={`scrubbing: ${String(scrubbing.enabled)}`}
                tone={scrubbing.enabled ? "success" : "danger"}
              />
              <Chip label={`sensitivity: ${scrubbing.sensitivity}x`} tone="brand" />
              <Chip label={`fine (Alt): ${scrubbing.fineMultiplier}x`} tone="info" />
              <Chip label={`coarse (Shift): ${scrubbing.coarseMultiplier}x`} tone="info" />
              <Chip
                label={`holdRepeat: ${scrubbing.holdRepeatDelayMs}ms / ${scrubbing.holdRepeatIntervalMs}ms`}
                tone="neutral"
              />
              <Chip
                label={`haptics: ${haptics.enabled ? haptics.intensity : "off"}`}
                tone={haptics.enabled ? "success" : "neutral"}
              />
              <Chip
                label={`audio: ${audio.enabled ? audio.profile : "off"}`}
                tone={audio.enabled ? "accent" : "neutral"}
              />
            </Stack>

            <Surface padding="sm" emphasis="outline">
              <Text size="xs" muted>
                <strong>Live Tactile Log:</strong> {lastTactile}
              </Text>
            </Surface>
          </Stack>
        </Surface>

        <Grid columns={3} gap="lg">
          <Card header={<Heading level={4}>NumberInput & CurrencyInput</Heading>}>
            <Stack direction="vertical" gap="md">
              <Stack direction="vertical" gap="xs">
                <Text size="xs" muted>
                  NumberInput (drag or hold steppers)
                </Text>
                <NumberInput
                  value={numberVal}
                  min={0}
                  max={500}
                  step={1}
                  ariaLabel="Scrubbable number value"
                  onChange={(next) => {
                    setNumberVal(next);
                    setLastTactile(`NumberInput adjusted to ${next}.`);
                  }}
                />
              </Stack>

              <Stack direction="vertical" gap="xs">
                <Text size="xs" muted>
                  CurrencyInput (scrub or switch currency)
                </Text>
                <CurrencyInput
                  minorUnits={currencyMinorUnits}
                  currency={currencyCode}
                  currencies={["USD", "EUR", "GBP", "JPY"]}
                  ariaLabel="Scrubbable budget amount"
                  onChangeMinorUnits={(nextMinor) => {
                    setCurrencyMinorUnits(nextMinor);
                    setLastTactile(
                      `CurrencyInput updated to ${(nextMinor / 100).toFixed(2)} ${currencyCode}.`,
                    );
                  }}
                  onCurrencyChange={(nextCurrency) => {
                    setCurrencyCode(nextCurrency);
                    setLastTactile(`Switched CurrencyInput to ${nextCurrency}.`);
                  }}
                />
              </Stack>
            </Stack>
          </Card>

          <Card header={<Heading level={4}>Slider & RangeSlider</Heading>}>
            <Stack direction="vertical" gap="md">
              <Stack direction="vertical" gap="xs">
                <Text size="xs" muted>
                  Slider ({sliderVal}%) — double-tap to reset
                </Text>
                <Slider
                  value={sliderVal}
                  min={0}
                  max={100}
                  step={1}
                  showValueTooltip
                  formatValue={(v) => `${v}%`}
                  ariaLabel="Scrubbable gain slider"
                  onChange={(next) => {
                    setSliderVal(next);
                    setLastTactile(`Slider set to ${next}%.`);
                  }}
                />
              </Stack>

              <Stack direction="vertical" gap="xs">
                <Text size="xs" muted>
                  RangeSlider (${rangeVal[0]} – ${rangeVal[1]}) — pan middle bar
                </Text>
                <RangeSlider
                  value={rangeVal}
                  min={0}
                  max={1000}
                  step={10}
                  minGap={50}
                  showValueTooltip
                  formatValue={(v) => `$${v}`}
                  ariaLabel="Price range slider"
                  onChange={(next) => {
                    setRangeVal(next);
                    setLastTactile(`RangeSlider updated to $${next[0]} – $${next[1]}.`);
                  }}
                />
              </Stack>
            </Stack>
          </Card>

          <Card header={<Heading level={4}>Switch, Rating & SegmentedControl</Heading>}>
            <Stack direction="vertical" gap="md">
              <Switch
                checked={tactileEnabled}
                label="Drag-to-Toggle Tactile Feedback"
                description="Swipe or click the thumb to toggle state."
                onCheckedChange={(checked) => {
                  setTactileEnabled(checked);
                  setLastTactile(`Toggled tactile switch ${checked ? "ON" : "OFF"}.`);
                }}
              />
              <Switch
                checked={autoSnapEnabled}
                label="Snap Detent Alignment"
                description="Snap scrubbed values to major ticks."
                onCheckedChange={(checked) => {
                  setAutoSnapEnabled(checked);
                  setLastTactile(`Toggled snap alignment ${checked ? "ON" : "OFF"}.`);
                }}
              />
              <Stack direction="vertical" gap="xs">
                <Text size="xs" muted>
                  Rating ({ratingVal} / 5) — drag horizontally to scrub
                </Text>
                <Rating
                  value={ratingVal}
                  max={5}
                  allowHalf
                  ariaLabel="Tactile star rating"
                  onChange={(next) => {
                    setRatingVal(next);
                    setLastTactile(`Rating scrubbed to ${next} stars.`);
                  }}
                />
              </Stack>
              <SegmentedControl
                options={SCRUB_MODE_OPTIONS}
                value={scrubMode}
                size="sm"
                ariaLabel="Scrubbing modifier mode"
                onChange={(next) => {
                  setScrubMode(next);
                  setLastTactile(`Selected SegmentedControl mode "${next}".`);
                }}
              />
            </Stack>
          </Card>
        </Grid>

        <Grid columns={2} gap="lg">
          <Card header={<Heading level={4}>TimePicker (Vertical Column Scrub)</Heading>}>
            <Stack direction="vertical" gap="sm">
              <TimePicker
                hours={timeVal.hours}
                minutes={timeVal.minutes}
                seconds={timeVal.seconds}
                hourFormat="24"
                showSeconds
                onChange={(next) => {
                  setTimeVal(next);
                  const hh = String(next.hours).padStart(2, "0");
                  const mm = String(next.minutes).padStart(2, "0");
                  const ss = String(next.seconds).padStart(2, "0");
                  setLastTactile(`TimePicker scrubbed to ${hh}:${mm}:${ss}.`);
                }}
              />
            </Stack>
          </Card>

          <Card header={<Heading level={4}>StatCard (Interactive Sparkline)</Heading>}>
            <StatCard
              label="Interaction Frame Stability"
              value="99.4%"
              delta="+2.8%"
              baseline="vs. 96.6% prior sprint"
              deltaTone="success"
              sparklineData={SPARKLINE_SERIES}
              sparklineLabel="12-day frame stability trend"
              tilt
            />
          </Card>
        </Grid>
      </Stack>
    </div>
  );
}

const meta: Meta = {
  title: "Design Labs/Advanced Interactions Lab",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Flagship interactive laboratory for Voloux's four global interaction sub-axes: Drag & Drop, Resizing, Mobile Gestures, and Scrubbing & Tactile feedback. Open the floating Voloux Config Studio (Motion & Input tab) to live-edit thresholds, preview styles, snap grids, and haptics/audio profiles while interacting with every component.",
      },
    },
  },
};

export default meta;

type Story = StoryObj;

export const DragAndDropShowcase: Story = { render: () => <DragAndDropShowcaseView /> };

export const ResizingShowcase: Story = { render: () => <ResizingShowcaseView /> };

export const MobileGesturesShowcase: Story = { render: () => <MobileGesturesShowcaseView /> };

export const ScrubbingAndTactileShowcase: Story = {
  render: () => <ScrubbingAndTactileShowcaseView />,
};
