import { useMemo, useState } from "react";
import { SELECT_STORY } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";

import {
  Accordion,
  ActionBar,
  ActionSheet,
  Alert,
  AlertDialog,
  AspectRatio,
  AudioPlayer,
  Avatar,
  AvatarGroup,
  BackToTop,
  Badge,
  Banner,
  Blockquote,
  BottomSheet,
  BottomTabBar,
  Breadcrumbs,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  ChartSuite,
  ChatComposer,
  ChatThread,
  Checkbox,
  CheckboxGroup,
  Chip,
  Coachmark,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  CommandPalette,
  CommentThread,
  Container,
  ContextMenu,
  CopyButton,
  CurrencyInput,
  DataTable,
  DatePicker,
  DateRangePicker,
  DiffViewer,
  Divider,
  Drawer,
  DropdownMenu,
  DurationPicker,
  EmptyState,
  FileUpload,
  FilterBar,
  FloatingActionButton,
  FormField,
  Grid,
  Heading,
  Highlight,
  HoldToConfirmButton,
  HoverCard,
  Icon,
  IconButton,
  Image,
  ImageCropper,
  InlineCode,
  KanbanBoard,
  Kbd,
  KeyValueList,
  Lightbox,
  Link,
  List,
  MapSurface,
  MarkdownInput,
  Masonry,
  Modal,
  MultiSelect,
  NavigationRail,
  NotificationCenter,
  NumberInput,
  OtpInput,
  Pagination,
  PasswordInput,
  PhoneInput,
  PinPad,
  Popover,
  PricingTable,
  ProgressBar,
  ProgressRing,
  QrCode,
  RadioGroup,
  RangeSlider,
  Rating,
  ReactionPicker,
  RichTextEditor,
  ScheduleView,
  ScrollArea,
  SearchInput,
  SegmentedControl,
  Select,
  Sidebar,
  SignaturePad,
  Skeleton,
  SkipLink,
  Slider,
  SortableList,
  Spinner,
  SplitButton,
  SplitPane,
  Stack,
  StatCard,
  Stepper,
  StickyHeader,
  StreamingMessage,
  Surface,
  SwipeableRow,
  Switch,
  TableOfContents,
  Tabs,
  TagInput,
  Text,
  TextArea,
  TextField,
  TimePicker,
  Timeline,
  Toast,
  ToggleButton,
  Tooltip,
  TopAppBar,
  TreeView,
  VideoPlayer,
} from "@voloux/ui";

import { sampleMedia } from "../../constants/sample_media.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

interface GalleryItem {
  readonly name: string;
  readonly domain: string;
  readonly span?: 1 | 2 | "full" | undefined;
  readonly render: () => ReactElement;
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
}

function toStoryId(domain: string, name: string): string {
  return `components-${toSlug(domain)}-${toSlug(name)}--playground`;
}

function OverlayToggleDemo({
  label,
  renderOverlay,
}: {
  readonly label: string;
  readonly renderOverlay: (open: boolean, setOpen: (next: boolean) => void) => ReactElement;
}): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button
        emphasis="soft"
        onPress={() => {
          setOpen(true);
        }}
      >
        Open {label}
      </Button>
      {renderOverlay(open, setOpen)}
    </div>
  );
}

function InteractiveCounterButton(): ReactElement {
  const [savedCount, setSavedCount] = useState(0);
  return (
    <Button
      onPress={() => {
        setSavedCount((count) => count + 1);
      }}
    >
      {savedCount === 0 ? "Save" : `Saved (${savedCount})`}
    </Button>
  );
}

function InteractiveIconAction(): ReactElement {
  const [starred, setStarred] = useState(false);
  return (
    <IconButton
      ariaLabel={starred ? "Remove bookmark" : "Bookmark item"}
      emphasis={starred ? "solid" : "soft"}
      icon={<Icon name={starred ? "star-fill" : "star"} size={16} />}
      onPress={() => {
        setStarred((prev) => !prev);
      }}
    />
  );
}

function InteractiveSplitButtonDemo(): ReactElement {
  const [target, setTarget] = useState("Production");
  return (
    <SplitButton
      label={`Deploy (${target})`}
      onPress={() => {
        setTarget("Production");
      }}
      onSelectMenuItem={(id) => {
        setTarget(id === "staging" ? "Staging" : "Preview");
      }}
      menuItems={[
        { id: "staging", label: "Deploy Staging" },
        { id: "preview", label: "Deploy Preview" },
      ]}
    />
  );
}

function InteractiveHoldConfirmDemo(): ReactElement {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <HoldToConfirmButton
      onConfirm={() => {
        setConfirmed(true);
      }}
    >
      {confirmed ? "Confirmed" : "Hold to Delete"}
    </HoldToConfirmButton>
  );
}

function InteractiveActionBarDemo(): ReactElement {
  const [selectedCount, setSelectedCount] = useState(3);
  return (
    <div style={{ position: "relative", minHeight: 64 }}>
      {selectedCount > 0 ? (
        <ActionBar
          selectedCount={selectedCount}
          actions={[
            {
              id: "archive",
              label: "Archive",
              onPress: () => {
                setSelectedCount(0);
              },
            },
            {
              id: "duplicate",
              label: "Duplicate",
              onPress: () => {
                setSelectedCount((count) => count + 1);
              },
            },
          ]}
          onClear={() => {
            setSelectedCount(0);
          }}
          style={{ position: "absolute", left: 8, right: 8, bottom: 8 }}
        />
      ) : (
        <Button
          size="sm"
          emphasis="soft"
          onPress={() => {
            setSelectedCount(3);
          }}
        >
          Restore 3 selected
        </Button>
      )}
    </div>
  );
}

function InteractiveBottomTabBarDemo(): ReactElement {
  const [activeId, setActiveId] = useState("home");
  return (
    <BottomTabBar
      items={[
        { id: "home", label: "Home", icon: <Icon name="house" size={16} /> },
        { id: "search", label: "Search", icon: <Icon name="search" size={16} /> },
        { id: "settings", label: "Settings", icon: <Icon name="gear" size={16} /> },
      ]}
      activeId={activeId}
      onSelect={setActiveId}
    />
  );
}

function InteractiveNavigationRailDemo(): ReactElement {
  const [activeId, setActiveId] = useState("home");
  return (
    <NavigationRail
      items={[
        { id: "home", label: "Home", icon: <Icon name="house" size={16} /> },
        { id: "search", label: "Search", icon: <Icon name="search" size={16} /> },
        { id: "alerts", label: "Alerts", icon: <Icon name="bell" size={16} /> },
      ]}
      activeId={activeId}
      onSelect={setActiveId}
    />
  );
}

function InteractiveSidebarDemo(): ReactElement {
  const [activeId, setActiveId] = useState("overview");
  return (
    <Sidebar
      sections={[
        {
          id: "main",
          title: "Workspace",
          items: [
            { id: "overview", label: "Overview" },
            { id: "tokens", label: "Design Tokens" },
            { id: "releases", label: "Releases" },
          ],
        },
      ]}
      activeId={activeId}
      onSelect={setActiveId}
    />
  );
}

function InteractivePaginationDemo(): ReactElement {
  const [page, setPage] = useState(2);
  return <Pagination page={page} totalPages={5} onPageChange={setPage} />;
}

function InteractiveBackToTopDemo(): ReactElement {
  const [clicks, setClicks] = useState(0);
  return (
    <div style={{ position: "relative", minHeight: 64 }}>
      <Text size="sm" muted>
        Scroll triggers: {clicks}
      </Text>
      <BackToTop
        visible
        onPress={() => {
          setClicks((count) => count + 1);
        }}
        style={{ position: "absolute", right: 8, bottom: 8 }}
      />
    </div>
  );
}

function InteractiveFilterBarDemo(): ReactElement {
  const [activeFilters, setActiveFilters] = useState<
    ComponentProps<typeof FilterBar>["activeFilters"]
  >([{ id: "f1", facetId: "status", operator: "is", value: "Open" }]);

  return (
    <FilterBar
      facets={[
        { id: "status", label: "Status", options: ["Open", "In Review", "Resolved"] },
        { id: "platform", label: "Platform", options: ["Web", "iOS", "Android"] },
      ]}
      activeFilters={activeFilters}
      onChange={setActiveFilters}
    />
  );
}

function InteractiveSortableListDemo(): ReactElement {
  const [items, setItems] = useState<
    ReadonlyArray<{ readonly id: string; readonly label: string }>
  >([
    { id: "1", label: "1. Compile OKLCH tokens" },
    { id: "2", label: "2. Run APCA contrast guard" },
    { id: "3", label: "3. Ship Web + Native" },
  ]);
  return <SortableList items={items} onReorder={setItems} />;
}

function InteractiveChatComposerDemo(): ReactElement {
  const [lastSent, setLastSent] = useState<string | undefined>(undefined);
  return (
    <Stack gap="2">
      <ChatComposer
        onSend={(message) => {
          setLastSent(message);
        }}
      />
      {lastSent === undefined ? undefined : (
        <Text size="sm" muted>
          Sent: {lastSent}
        </Text>
      )}
    </Stack>
  );
}

const DOMAINS = [
  "All",
  "Layout",
  "Typography",
  "Actions",
  "Forms",
  "Selection",
  "Temporal",
  "Navigation",
  "Overlays",
  "Feedback",
  "Collections",
  "Media",
  "Surfaces",
] as const;

const GALLERY_ITEMS: readonly GalleryItem[] = [
  // 01. Layout (10)
  { name: "Surface", domain: "Layout", render: () => <Surface padding="3">Surface</Surface> },
  {
    name: "Stack",
    domain: "Layout",
    render: () => (
      <Stack direction="horizontal" gap="2">
        <Chip label="A" />
        <Chip label="B" />
      </Stack>
    ),
  },
  {
    name: "Grid",
    domain: "Layout",
    render: () => (
      <Grid columns={2} gap="2">
        <Surface padding="2">1</Surface>
        <Surface padding="2">2</Surface>
      </Grid>
    ),
  },
  {
    name: "Masonry",
    domain: "Layout",
    render: () => (
      <Masonry columns={2} gap="2">
        <Surface padding="2">Tile A</Surface>
        <Surface padding="3">Tile B</Surface>
      </Masonry>
    ),
  },
  { name: "Container", domain: "Layout", render: () => <Container>Bounded content</Container> },
  {
    name: "ScrollArea",
    domain: "Layout",
    render: () => <ScrollArea style={{ maxHeight: 64 }}>Scrollable content region</ScrollArea>,
  },
  {
    name: "SplitPane",
    domain: "Layout",
    span: 2,
    render: () => (
      <SplitPane
        primary={<Surface padding="3">Left Pane</Surface>}
        secondary={<Surface padding="3">Right Pane</Surface>}
        style={{ height: 180 }}
      />
    ),
  },
  { name: "Divider", domain: "Layout", render: () => <Divider /> },
  {
    name: "AspectRatio",
    domain: "Layout",
    render: () => <AspectRatio ratio={16 / 9}>16:9 Frame</AspectRatio>,
  },
  {
    name: "StickyHeader",
    domain: "Layout",
    render: () => <StickyHeader scrolled>Pinned Header</StickyHeader>,
  },

  // 02. Typography (7)
  { name: "Text", domain: "Typography", render: () => <Text>Adaptive body typography.</Text> },
  { name: "Heading", domain: "Typography", render: () => <Heading level={3}>Heading 3</Heading> },
  {
    name: "CodeBlock",
    domain: "Typography",
    render: () => <CodeBlock code="const preset = 'liquid-glass';" language="ts" />,
  },
  {
    name: "InlineCode",
    domain: "Typography",
    render: () => <InlineCode>voloux.config.json</InlineCode>,
  },
  {
    name: "Blockquote",
    domain: "Typography",
    render: () => <Blockquote author="Voloux">Uniformity across every surface.</Blockquote>,
  },
  { name: "Kbd", domain: "Typography", render: () => <Kbd keys={["mod", "K"]} /> },
  {
    name: "Highlight",
    domain: "Typography",
    render: () => <Highlight text="Search Voloux components" queries={["Voloux"]} />,
  },

  // 03. Actions (10)
  { name: "Button", domain: "Actions", render: () => <InteractiveCounterButton /> },
  { name: "IconButton", domain: "Actions", render: () => <InteractiveIconAction /> },
  {
    name: "ButtonGroup",
    domain: "Actions",
    render: () => (
      <ButtonGroup>
        <Button emphasis="outline">Left</Button>
        <Button emphasis="outline">Center</Button>
        <Button emphasis="outline">Right</Button>
      </ButtonGroup>
    ),
  },
  { name: "SplitButton", domain: "Actions", render: () => <InteractiveSplitButtonDemo /> },
  { name: "ToggleButton", domain: "Actions", render: () => <ToggleButton>Bold</ToggleButton> },
  {
    name: "Link",
    domain: "Actions",
    render: () => <Link href="https://voloux.dev">Documentation</Link>,
  },
  {
    name: "FloatingActionButton",
    domain: "Actions",
    render: () => (
      <div style={{ position: "relative", minHeight: 64 }}>
        <FloatingActionButton
          ariaLabel="Create"
          icon={<Icon name="plus-lg" size={18} />}
          style={{ position: "absolute", right: 8, bottom: 8 }}
        />
      </div>
    ),
  },
  { name: "CopyButton", domain: "Actions", render: () => <CopyButton value="npm i @voloux/ui" /> },
  { name: "HoldToConfirmButton", domain: "Actions", render: () => <InteractiveHoldConfirmDemo /> },
  { name: "ActionBar", domain: "Actions", render: () => <InteractiveActionBarDemo /> },

  // 04. Forms (14)
  {
    name: "FormField",
    domain: "Forms",
    render: () => (
      <FormField label="Email">
        <TextField ariaLabel="Email" placeholder="ada@voloux.dev" />
      </FormField>
    ),
  },
  {
    name: "TextField",
    domain: "Forms",
    render: () => <TextField ariaLabel="Full name" placeholder="Full name" />,
  },
  {
    name: "TextArea",
    domain: "Forms",
    render: () => <TextArea ariaLabel="Release notes" placeholder="Release notes" />,
  },
  {
    name: "SearchInput",
    domain: "Forms",
    render: () => <SearchInput ariaLabel="Search components" placeholder="Search..." />,
  },
  {
    name: "PasswordInput",
    domain: "Forms",
    render: () => <PasswordInput ariaLabel="Password" placeholder="Password" />,
  },
  {
    name: "NumberInput",
    domain: "Forms",
    render: () => <NumberInput ariaLabel="Quantity" defaultValue={42} />,
  },
  {
    name: "CurrencyInput",
    domain: "Forms",
    render: () => <CurrencyInput ariaLabel="Unit price" minorUnits={4999} currency="USD" />,
  },
  {
    name: "PhoneInput",
    domain: "Forms",
    render: () => <PhoneInput ariaLabel="Phone number" defaultValue="5551234567" />,
  },
  { name: "OtpInput", domain: "Forms", render: () => <OtpInput length={6} /> },
  { name: "PinPad", domain: "Forms", render: () => <PinPad length={4} /> },
  {
    name: "TagInput",
    domain: "Forms",
    render: () => <TagInput defaultTags={["react", "native", "oklch"]} />,
  },
  {
    name: "RichTextEditor",
    domain: "Forms",
    render: () => <RichTextEditor defaultValue="Editable rich document." />,
  },
  {
    name: "MarkdownInput",
    domain: "Forms",
    render: () => <MarkdownInput defaultValue="# Voloux" />,
  },
  { name: "SignaturePad", domain: "Forms", render: () => <SignaturePad /> },

  // 05. Selection (14)
  { name: "Checkbox", domain: "Selection", render: () => <Checkbox label="Accept terms" /> },
  {
    name: "CheckboxGroup",
    domain: "Selection",
    render: () => (
      <CheckboxGroup
        options={[
          { value: "web", label: "Web" },
          { value: "ios", label: "iOS" },
          { value: "android", label: "Android" },
        ]}
      />
    ),
  },
  {
    name: "RadioGroup",
    domain: "Selection",
    render: () => (
      <RadioGroup
        options={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
          { value: "system", label: "System" },
        ]}
      />
    ),
  },
  { name: "Switch", domain: "Selection", render: () => <Switch label="Haptics" defaultChecked /> },
  {
    name: "SegmentedControl",
    domain: "Selection",
    render: () => (
      <SegmentedControl
        ariaLabel="Time range"
        options={[
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
          { value: "month", label: "Month" },
        ]}
      />
    ),
  },
  {
    name: "Select",
    domain: "Selection",
    render: () => (
      <Select
        ariaLabel="Country"
        options={[
          { value: "us", label: "United States" },
          { value: "gb", label: "United Kingdom" },
          { value: "jp", label: "Japan" },
        ]}
      />
    ),
  },
  {
    name: "MultiSelect",
    domain: "Selection",
    render: () => (
      <MultiSelect
        options={[
          { value: "tokens", label: "Design Tokens" },
          { value: "motion", label: "Motion Physics" },
          { value: "optics", label: "Glass Optics" },
        ]}
      />
    ),
  },
  {
    name: "Combobox",
    domain: "Selection",
    render: () => (
      <Combobox
        options={[
          { value: "elevated", label: "Elevated Preset" },
          { value: "liquid-glass", label: "Liquid Glass Preset" },
          { value: "brutalist", label: "Brutalist Preset" },
        ]}
      />
    ),
  },
  {
    name: "Slider",
    domain: "Selection",
    render: () => <Slider ariaLabel="Opacity level" defaultValue={60} />,
  },
  {
    name: "RangeSlider",
    domain: "Selection",
    render: () => <RangeSlider defaultValue={[20, 80]} />,
  },
  {
    name: "ColorPicker",
    domain: "Selection",
    render: () => <ColorPicker defaultValue="#2563EB" />,
  },
  { name: "Rating", domain: "Selection", render: () => <Rating defaultValue={4} /> },
  {
    name: "FileUpload",
    domain: "Selection",
    render: () => (
      <FileUpload
        files={[
          {
            id: "f1",
            name: "design-tokens.json",
            size: 24_800,
            type: "application/json",
            progress: 100,
            status: "complete",
          },
          {
            id: "f2",
            name: "voloux-theme.css",
            size: 12_400,
            type: "text/css",
            progress: 65,
            status: "uploading",
          },
        ]}
      />
    ),
  },
  {
    name: "ReactionPicker",
    domain: "Selection",
    render: () => (
      <ReactionPicker
        reactions={[
          { id: "up", emoji: "👍", label: "Like", count: 4 },
          { id: "check", emoji: "✅", label: "Approved", count: 7 },
          { id: "eyes", emoji: "👀", label: "Reviewing", count: 2 },
        ]}
      />
    ),
  },

  // 06. Temporal (6)
  {
    name: "DatePicker",
    domain: "Temporal",
    render: () => <DatePicker defaultValue="2026-12-14" />,
  },
  {
    name: "DateRangePicker",
    domain: "Temporal",
    render: () => <DateRangePicker defaultValue={{ start: "2026-12-01", end: "2026-12-14" }} />,
  },
  { name: "TimePicker", domain: "Temporal", render: () => <TimePicker /> },
  {
    name: "DurationPicker",
    domain: "Temporal",
    render: () => <DurationPicker defaultTotalSeconds={150} />,
  },
  { name: "Calendar", domain: "Temporal", render: () => <Calendar year={2026} month={11} /> },
  {
    name: "ScheduleView",
    domain: "Temporal",
    span: 2,
    render: () => (
      <ScheduleView
        defaultView="agenda"
        events={[
          {
            id: "ev-1",
            title: "Design System Sync",
            subtitle: "Room A · 30m",
            startMinutes: 600,
            endMinutes: 630,
            dayIndex: 0,
            tone: "brand",
          },
          {
            id: "ev-2",
            title: "Release Readiness",
            subtitle: "Platform Team",
            startMinutes: 780,
            endMinutes: 840,
            dayIndex: 0,
            tone: "success",
          },
        ]}
      />
    ),
  },

  // 07. Navigation (12)
  { name: "TopAppBar", domain: "Navigation", render: () => <TopAppBar title="Workspace" /> },
  { name: "BottomTabBar", domain: "Navigation", render: () => <InteractiveBottomTabBarDemo /> },
  { name: "NavigationRail", domain: "Navigation", render: () => <InteractiveNavigationRailDemo /> },
  { name: "Sidebar", domain: "Navigation", render: () => <InteractiveSidebarDemo /> },
  {
    name: "Tabs",
    domain: "Navigation",
    render: () => (
      <Tabs
        items={[
          { value: "overview", label: "Overview", content: "Tokens compiled from config." },
          { value: "specs", label: "Specs", content: "WCAG 2.2 + APCA contrast verified." },
        ]}
      />
    ),
  },
  {
    name: "Breadcrumbs",
    domain: "Navigation",
    render: () => (
      <Breadcrumbs
        items={[
          { id: "1", label: "Home" },
          { id: "2", label: "Library" },
          { id: "3", label: "Tokens" },
        ]}
      />
    ),
  },
  { name: "Pagination", domain: "Navigation", render: () => <InteractivePaginationDemo /> },
  {
    name: "Stepper",
    domain: "Navigation",
    render: () => (
      <Stepper
        steps={[
          { id: "1", label: "Config" },
          { id: "2", label: "Verify" },
          { id: "3", label: "Ship" },
        ]}
        activeStep={1}
      />
    ),
  },
  {
    name: "CommandPalette",
    domain: "Navigation",
    render: () => (
      <OverlayToggleDemo
        label="CommandPalette"
        renderOverlay={(open, setOpen) => (
          <CommandPalette
            open={open}
            onOpenChange={setOpen}
            items={[
              { id: "1", label: "Switch Preset" },
              { id: "2", label: "Open Token Matrix" },
              { id: "3", label: "Toggle Dark Scheme" },
            ]}
          />
        )}
      />
    ),
  },
  {
    name: "TableOfContents",
    domain: "Navigation",
    render: () => (
      <TableOfContents
        items={[
          { id: "intro", label: "Introduction", depth: 1 },
          { id: "tokens", label: "OKLCH Tokens", depth: 2 },
          { id: "motion", label: "Spring Physics", depth: 2 },
        ]}
      />
    ),
  },
  {
    name: "SkipLink",
    domain: "Navigation",
    render: () => (
      <Stack gap="2">
        <SkipLink
          label="Skip to main content"
          targetId="gallery-skip-target"
          style={{
            position: "static",
            width: "auto",
            height: "auto",
            paddingInline: 14,
            paddingBlock: 8,
            margin: 0,
            overflow: "visible",
            opacity: 1,
            transform: "translateY(0)",
            borderRadius: 8,
            backgroundColor: "var(--vx-brand-9)",
            color: "var(--vx-brand-on-solid)",
            textDecoration: "none",
            fontSize: 13,
            fontWeight: 600,
            alignSelf: "flex-start",
          }}
        />
        <Text size="xs" muted>
          Visible keyboard-focusable preview for rapid landmark navigation.
        </Text>
      </Stack>
    ),
  },
  { name: "BackToTop", domain: "Navigation", render: () => <InteractiveBackToTopDemo /> },

  // 08. Overlays (11)
  {
    name: "Modal",
    domain: "Overlays",
    render: () => (
      <OverlayToggleDemo
        label="Modal"
        renderOverlay={(open, setOpen) => (
          <Modal open={open} onOpenChange={setOpen} title="Voloux Modal">
            Modal content body
          </Modal>
        )}
      />
    ),
  },
  {
    name: "AlertDialog",
    domain: "Overlays",
    render: () => (
      <OverlayToggleDemo
        label="AlertDialog"
        renderOverlay={(open, setOpen) => (
          <AlertDialog
            open={open}
            onOpenChange={setOpen}
            title="Confirm Action"
            onConfirm={() => {
              setOpen(false);
            }}
          />
        )}
      />
    ),
  },
  {
    name: "BottomSheet",
    domain: "Overlays",
    render: () => (
      <OverlayToggleDemo
        label="BottomSheet"
        renderOverlay={(open, setOpen) => (
          <BottomSheet open={open} onOpenChange={setOpen} title="Options">
            Sheet details
          </BottomSheet>
        )}
      />
    ),
  },
  {
    name: "Drawer",
    domain: "Overlays",
    render: () => (
      <OverlayToggleDemo
        label="Drawer"
        renderOverlay={(open, setOpen) => (
          <Drawer open={open} onOpenChange={setOpen} title="Inspector">
            Drawer panel
          </Drawer>
        )}
      />
    ),
  },
  {
    name: "Popover",
    domain: "Overlays",
    render: () => <Popover trigger="Popover Trigger">Popover details</Popover>,
  },
  {
    name: "Tooltip",
    domain: "Overlays",
    render: () => (
      <Tooltip content="Helpful tooltip">
        <Button emphasis="soft" size="sm">
          Hover target
        </Button>
      </Tooltip>
    ),
  },
  {
    name: "DropdownMenu",
    domain: "Overlays",
    render: () => (
      <DropdownMenu
        trigger="Actions"
        items={[
          { id: "edit", label: "Edit" },
          { id: "duplicate", label: "Duplicate" },
          { id: "archive", label: "Archive" },
        ]}
      />
    ),
  },
  {
    name: "ContextMenu",
    domain: "Overlays",
    render: () => (
      <ContextMenu
        trigger="Right-click area"
        items={[
          { id: "copy", label: "Copy Token" },
          { id: "inspect", label: "Inspect Optics" },
        ]}
      />
    ),
  },
  {
    name: "HoverCard",
    domain: "Overlays",
    render: () => <HoverCard trigger="Ada Lovelace" content="Principal Engineer" />,
  },
  {
    name: "ActionSheet",
    domain: "Overlays",
    render: () => (
      <OverlayToggleDemo
        label="ActionSheet"
        renderOverlay={(open, setOpen) => (
          <ActionSheet
            open={open}
            onOpenChange={setOpen}
            actions={[
              {
                id: "share",
                label: "Share Link",
                onPress: () => {
                  setOpen(false);
                },
              },
              {
                id: "export",
                label: "Export JSON",
                onPress: () => {
                  setOpen(false);
                },
              },
            ]}
          />
        )}
      />
    ),
  },
  {
    name: "Lightbox",
    domain: "Overlays",
    render: () => (
      <OverlayToggleDemo
        label="Lightbox"
        renderOverlay={(open, setOpen) => (
          <Lightbox
            open={open}
            onOpenChange={setOpen}
            items={[{ src: sampleMedia.landscapePhoto, alt: "Preview" }]}
          />
        )}
      />
    ),
  },

  // 09. Feedback (11)
  {
    name: "Toast",
    domain: "Feedback",
    render: () => (
      <div style={{ position: "relative", minHeight: 64 }}>
        <Toast
          title="Saved changes"
          tone="success"
          style={{ position: "absolute", left: 8, right: 8, top: 8 }}
        />
      </div>
    ),
  },
  {
    name: "Banner",
    domain: "Feedback",
    render: () => <Banner title="Maintenance window" tone="warning" />,
  },
  {
    name: "Alert",
    domain: "Feedback",
    render: () => <Alert title="Heads up" description="Tokens synced." />,
  },
  { name: "Badge", domain: "Feedback", render: () => <Badge count={12} /> },
  { name: "Chip", domain: "Feedback", render: () => <Chip label="Liquid Glass" /> },
  { name: "ProgressBar", domain: "Feedback", render: () => <ProgressBar value={65} /> },
  { name: "ProgressRing", domain: "Feedback", render: () => <ProgressRing value={78} /> },
  { name: "Spinner", domain: "Feedback", render: () => <Spinner /> },
  { name: "Skeleton", domain: "Feedback", render: () => <Skeleton variant="text" lines={2} /> },
  { name: "EmptyState", domain: "Feedback", render: () => <EmptyState title="No results" /> },
  {
    name: "Coachmark",
    domain: "Feedback",
    render: () => (
      <OverlayToggleDemo
        label="Coachmark"
        renderOverlay={(open, setOpen) => (
          <Coachmark
            open={open}
            onFinish={() => {
              setOpen(false);
            }}
            onSkip={() => {
              setOpen(false);
            }}
            steps={[{ title: "Welcome", description: "Explore Voloux." }]}
          />
        )}
      />
    ),
  },

  // 10. Collections (14)
  {
    name: "Card",
    domain: "Collections",
    render: () => <Card header="Card Header">Card body</Card>,
  },
  {
    name: "List",
    domain: "Collections",
    render: () => (
      <List
        items={[
          { id: "1", label: "OKLCH Color Pipeline" },
          { id: "2", label: "Concentric Radius Engine" },
          { id: "3", label: "RK4 Spring Physics" },
        ]}
        itemHeight={36}
        viewportHeight={96}
        renderItem={(item) => <Text>{item.label}</Text>}
      />
    ),
  },
  {
    name: "SwipeableRow",
    domain: "Collections",
    render: () => (
      <SwipeableRow
        leadingActions={[{ id: "pin", label: "Pin", tone: "brand", onAction: () => undefined }]}
        trailingActions={[
          { id: "archive", label: "Archive", tone: "danger", onAction: () => undefined },
        ]}
      >
        <Surface padding="3" tier="recessed">
          <Text size="sm">Swipe left or right to reveal actions</Text>
        </Surface>
      </SwipeableRow>
    ),
  },
  {
    name: "DataTable",
    domain: "Collections",
    span: 2,
    render: () => (
      <DataTable
        columns={[
          { id: "name", header: "Package" },
          { id: "role", header: "Role" },
        ]}
        rows={[
          { id: "1", name: "@voloux/ui/tokens", role: "OKLCH & Contrast" },
          { id: "2", name: "@voloux/ui", role: "126 Components" },
        ]}
        getRowId={(row) => row.id}
      />
    ),
  },
  { name: "FilterBar", domain: "Collections", span: 2, render: () => <InteractiveFilterBarDemo /> },
  {
    name: "TreeView",
    domain: "Collections",
    render: () => (
      <TreeView
        nodes={[
          {
            id: "root",
            label: "packages/",
            children: [
              { id: "tokens", label: "tokens/" },
              { id: "ui", label: "ui/" },
            ],
          },
        ]}
      />
    ),
  },
  {
    name: "Accordion",
    domain: "Collections",
    render: () => (
      <Accordion
        items={[
          { id: "q1", title: "How does config work?", content: "Globally via voloux.config.json." },
          { id: "q2", title: "Does it support native?", content: "Yes, React Web + React Native." },
        ]}
      />
    ),
  },
  {
    name: "Collapsible",
    domain: "Collections",
    render: () => <Collapsible trigger="Details">Hidden details</Collapsible>,
  },
  {
    name: "Carousel",
    domain: "Collections",
    render: () => (
      <Carousel
        slides={[
          { id: "s1", content: "Slide 1: OKLCH Ramps" },
          { id: "s2", content: "Slide 2: Liquid Glass Optics" },
          { id: "s3", content: "Slide 3: RK4 Spring Motion" },
        ]}
      />
    ),
  },
  {
    name: "Timeline",
    domain: "Collections",
    render: () => (
      <Timeline
        items={[
          { id: "t1", title: "Config validated", timestamp: "09:15" },
          { id: "t2", title: "v1.0 Released", timestamp: "10:00" },
        ]}
      />
    ),
  },
  {
    name: "KeyValueList",
    domain: "Collections",
    render: () => (
      <KeyValueList
        items={[
          { key: "version", label: "Version", value: "1.0" },
          { key: "components", label: "Components", value: "126" },
        ]}
      />
    ),
  },
  {
    name: "StatCard",
    domain: "Collections",
    render: () => <StatCard label="Components" value="126" delta="Web + Native" />,
  },
  {
    name: "KanbanBoard",
    domain: "Collections",
    span: "full",
    render: () => (
      <KanbanBoard
        columns={[
          { id: "todo", title: "Todo", cards: [{ id: "c1", title: "Audit contrast" }] },
          { id: "done", title: "Done", cards: [{ id: "c2", title: "Ship tokens" }] },
        ]}
      />
    ),
  },
  { name: "SortableList", domain: "Collections", render: () => <InteractiveSortableListDemo /> },

  // 11. Media (10)
  { name: "Avatar", domain: "Media", render: () => <Avatar name="Ada Lovelace" /> },
  {
    name: "AvatarGroup",
    domain: "Media",
    render: () => (
      <AvatarGroup
        items={[
          { id: "1", name: "Ada", src: sampleMedia.avatarAda },
          { id: "2", name: "Grace", src: sampleMedia.avatarGrace },
        ]}
      />
    ),
  },
  {
    name: "Icon",
    domain: "Media",
    render: () => (
      <Stack align="center" direction="horizontal" gap="3" wrap>
        <Icon name="rocket-takeoff" size="xl" tone="accent" />
        <Icon name="shield-check" size="xl" tone="success" />
        <Icon name="lightning-charge-fill" size="xl" tone="warning" />
        <Icon name="bell-fill" size="xl" tone="info" />
        <Icon name="heart-fill" size="xl" tone="danger" />
      </Stack>
    ),
  },
  {
    name: "Image",
    domain: "Media",
    render: () => <Image src={sampleMedia.landscapePhoto} alt="Sample landscape" />,
  },
  {
    name: "ImageCropper",
    domain: "Media",
    render: () => <ImageCropper src={sampleMedia.landscapePhoto} alt="Crop preview" />,
  },
  {
    name: "VideoPlayer",
    domain: "Media",
    span: 2,
    render: () => (
      <VideoPlayer
        src={sampleMedia.sampleVideo}
        poster={sampleMedia.videoPoster}
        title="Product Demo"
      />
    ),
  },
  {
    name: "AudioPlayer",
    domain: "Media",
    render: () => <AudioPlayer src={sampleMedia.sampleAudio} title="Podcast" durationSec={180} />,
  },
  {
    name: "ChartSuite",
    domain: "Media",
    span: 2,
    render: () => (
      <ChartSuite
        type="line"
        series={[
          {
            id: "s1",
            label: "Adoption",
            data: [
              { label: "Q1", value: 25, x: 0 },
              { label: "Q2", value: 65, x: 1 },
              { label: "Q3", value: 88, x: 2 },
            ],
          },
        ]}
      />
    ),
  },
  { name: "QrCode", domain: "Media", render: () => <QrCode value="https://voloux.dev" /> },
  {
    name: "MapSurface",
    domain: "Media",
    span: 2,
    render: () => (
      <MapSurface
        center={{ lat: 37.7749, lng: -122.4194 }}
        markers={[
          {
            id: "sf-hq",
            label: "San Francisco HQ",
            lat: 37.7897,
            lng: -122.4014,
            description: "Design studio",
          },
          {
            id: "oak-lab",
            label: "Hardware Lab",
            lat: 37.8044,
            lng: -122.2712,
            description: "Optics prototyping",
          },
        ]}
      />
    ),
  },

  // 12. Surfaces (7)
  {
    name: "ChatThread",
    domain: "Surfaces",
    render: () => (
      <ChatThread
        messages={[
          {
            id: "m1",
            senderId: "ada",
            senderName: "Ada",
            body: "Design tokens compiled.",
            timestamp: "10:00",
            isCurrentUser: false,
          },
          {
            id: "m2",
            senderId: "me",
            senderName: "You",
            body: "APCA contrast checks passed.",
            timestamp: "10:01",
            isCurrentUser: true,
          },
        ]}
      />
    ),
  },
  { name: "ChatComposer", domain: "Surfaces", render: () => <InteractiveChatComposerDemo /> },
  {
    name: "StreamingMessage",
    domain: "Surfaces",
    render: () => <StreamingMessage content="Streaming response ready." />,
  },
  {
    name: "CommentThread",
    domain: "Surfaces",
    render: () => (
      <CommentThread
        comments={[
          { id: "c1", author: "Ada", body: "Looks uniform across presets.", timestamp: "2m" },
          { id: "c2", author: "Grace", body: "Concentric radii line up cleanly.", timestamp: "1m" },
        ]}
      />
    ),
  },
  {
    name: "NotificationCenter",
    domain: "Surfaces",
    span: 2,
    render: () => (
      <NotificationCenter
        items={[
          {
            id: "n-1",
            title: "Deployment succeeded",
            description: "v2.14.0 rolled out cleanly.",
            category: "Deployments",
            timestamp: "3m ago",
            read: false,
            tone: "success",
          },
          {
            id: "n-2",
            title: "Contrast audit passed",
            description: "All 32 light/dark pairs verified.",
            category: "Quality",
            timestamp: "12m ago",
            read: true,
            tone: "info",
          },
        ]}
      />
    ),
  },
  {
    name: "PricingTable",
    domain: "Surfaces",
    span: "full",
    render: () => (
      <PricingTable
        tiers={[
          {
            id: "starter",
            name: "Starter",
            monthlyPrice: 0,
            annualPrice: 0,
            features: [{ label: "Core tokens & presets" }],
          },
          {
            id: "pro",
            name: "Pro",
            monthlyPrice: 49,
            annualPrice: 39,
            features: [{ label: "All 126 components" }, { label: "Web + Native parity" }],
          },
        ]}
      />
    ),
  },
  {
    name: "DiffViewer",
    domain: "Surfaces",
    span: 2,
    render: () => <DiffViewer before="preset: flat" after="preset: liquid-glass" />,
  },
];

function AllComponentsGalleryView(): ReactElement {
  const [query, setQuery] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<string>("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GALLERY_ITEMS.filter((item) => {
      const domainMatch = selectedDomain === "All" || item.domain === selectedDomain;
      const queryMatch =
        q.length === 0 ||
        item.name.toLowerCase().includes(q) ||
        item.domain.toLowerCase().includes(q);
      return domainMatch && queryMatch;
    });
  }, [query, selectedDomain]);

  return (
    <Stack gap="5">
      <Surface padding="5" tier="raised">
        <Stack gap="3">
          <Heading level={2}>All 126 Voloux Components ({filtered.length} shown)</Heading>
          <Text>
            Filter by domain or search by component name. Use the toolbar or Voloux Config Studio to
            test every component simultaneously under any preset or JSON configuration.
          </Text>
          <SearchInput
            ariaLabel="Filter 126 components"
            placeholder="Filter 126 components..."
            value={query}
            onChange={setQuery}
          />
          <Stack direction="horizontal" gap="2" wrap>
            {DOMAINS.map((domain) => (
              <Button
                key={domain}
                emphasis={selectedDomain === domain ? "solid" : "soft"}
                size="sm"
                onPress={() => {
                  setSelectedDomain(domain);
                }}
              >
                {domain}
              </Button>
            ))}
          </Stack>
        </Stack>
      </Surface>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching components"
          description={`No components matched "${query}" in ${selectedDomain}.`}
          primaryAction={
            <Button
              emphasis="soft"
              onPress={() => {
                setQuery("");
                setSelectedDomain("All");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))",
            gap: 16,
            alignItems: "start",
          }}
        >
          {filtered.map((item) => {
            const storyId = toStoryId(item.domain, item.name);
            let gridColumn: string | undefined;
            if (item.span === "full") {
              gridColumn = "1 / -1";
            } else if (item.span === 2) {
              gridColumn = "span 2";
            }
            return (
              <Surface
                key={item.name}
                padding="4"
                radius="lg"
                tier="raised"
                style={{
                  gridColumn,
                  minWidth: 0,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    width: "100%",
                    paddingBottom: 8,
                    borderBottom: "1px solid var(--vx-border-subtle)",
                  }}
                >
                  <Text size="sm" weight="semibold">
                    {item.name} — {item.domain}
                  </Text>
                  <a
                    href={`./?path=/story/${storyId}`}
                    onClick={(event) => {
                      event.preventDefault();
                      addons.getChannel().emit(SELECT_STORY, { storyId });
                    }}
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: "var(--vx-brand-11)",
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Open story →
                  </a>
                </div>
                <div style={{ minWidth: 0, overflowX: "auto", overflowY: "visible" }}>
                  {item.render()}
                </div>
              </Surface>
            );
          })}
        </div>
      )}
    </Stack>
  );
}

const meta = {
  title: "Design Labs/All 126 Components Gallery",
  component: AllComponentsGalleryView,
} satisfies Meta<typeof AllComponentsGalleryView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const CompleteCatalog: Story = {};
