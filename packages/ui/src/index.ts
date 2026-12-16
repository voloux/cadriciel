export {
  collectConfigIssues,
  generateConfigJsonSchema,
  mergeConfig,
  presetDefinitions,
  resolveConfig,
  validPresets,
  validateConfig,
} from "@voloux/ui/config";
export {
  ClipboardAdapterContext,
  IconAdapterContext,
  IconDefaultsContext,
  VectorRendererAdapterContext,
  bootstrapIconNames,
  bootstrapIconPaths,
  isBootstrapIconName,
} from "@voloux/ui/primitives";
export {
  VolouxProvider,
  useBreakpoint,
  useColorScheme,
  useConcentricRadius,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
export {
  auditTokenContrast,
  compileTokens,
  emitNativeTokenModule,
  emitTailwindThemeCss,
  emitWebCss,
} from "@voloux/ui/tokens";

export { Icon } from "./components/icon/index.js";

export { useDoubleTap } from "./hooks/use-double-tap.js";
export { useLongPress } from "./hooks/use-long-press.js";
export { usePinchPanZoom } from "./hooks/use-pinch-pan-zoom.js";
export { usePullToRefresh } from "./hooks/use-pull-to-refresh.js";
export { useResizeHandle } from "./hooks/use-resize-handle.js";
export { useScrubDrag } from "./hooks/use-scrub-drag.js";
export { useSwipeGesture } from "./hooks/use-swipe-gesture.js";
export { useTactileFeedback } from "./hooks/use-tactile-feedback.js";

export {
  ActionBar,
  Button,
  ButtonGroup,
  CopyButton,
  FloatingActionButton,
  HoldToConfirmButton,
  IconButton,
  Link,
  SplitButton,
  ToggleButton,
} from "./domains/actions.js";
export {
  Accordion,
  Card,
  Carousel,
  Collapsible,
  DataTable,
  FilterBar,
  KanbanBoard,
  KeyValueList,
  List,
  SortableList,
  StatCard,
  SwipeableRow,
  Timeline,
  TreeView,
} from "./domains/collections.js";
export {
  Alert,
  Badge,
  Banner,
  Chip,
  Coachmark,
  EmptyState,
  ProgressBar,
  ProgressRing,
  Skeleton,
  Spinner,
  Toast,
} from "./domains/feedback.js";
export {
  CurrencyInput,
  FormField,
  FormFieldContext,
  MarkdownInput,
  NumberInput,
  OtpInput,
  PasswordInput,
  PhoneInput,
  PinPad,
  RichTextEditor,
  SearchInput,
  SignaturePad,
  TagInput,
  TextArea,
  TextField,
} from "./domains/forms.js";
export {
  AspectRatio,
  Container,
  Divider,
  Grid,
  Masonry,
  ScrollArea,
  SplitPane,
  Stack,
  StickyHeader,
  Surface,
} from "./domains/layout.js";
export {
  AudioPlayer,
  Avatar,
  AvatarGroup,
  ChartSuite,
  Image,
  ImageCropper,
  MapSurface,
  QrCode,
  VideoPlayer,
} from "./domains/media.js";
export {
  BackToTop,
  BottomTabBar,
  Breadcrumbs,
  CommandPalette,
  NavigationRail,
  Pagination,
  Sidebar,
  SkipLink,
  Stepper,
  TableOfContents,
  Tabs,
  TopAppBar,
} from "./domains/navigation.js";
export {
  ActionSheet,
  AlertDialog,
  BottomSheet,
  ContextMenu,
  Drawer,
  DropdownMenu,
  HoverCard,
  Lightbox,
  Modal,
  Popover,
  Tooltip,
} from "./domains/overlays.js";
export {
  Checkbox,
  CheckboxGroup,
  ColorPicker,
  Combobox,
  FileUpload,
  MultiSelect,
  RadioGroup,
  RangeSlider,
  Rating,
  ReactionPicker,
  SegmentedControl,
  Select,
  Slider,
  Switch,
} from "./domains/selection.js";
export {
  ChatComposer,
  ChatThread,
  CommentThread,
  DiffViewer,
  NotificationCenter,
  PricingTable,
  StreamingMessage,
} from "./domains/surfaces.js";
export {
  Calendar,
  DatePicker,
  DateRangePicker,
  DurationPicker,
  ScheduleView,
  TimePicker,
} from "./domains/temporal.js";
export {
  Blockquote,
  CodeBlock,
  Heading,
  Highlight,
  InlineCode,
  Kbd,
  Text,
} from "./domains/typography.js";

export type {
  ConfigValidationIssue,
  ConfigValidationResult,
  PartialVolouxConfig,
  ResolvedVolouxConfig,
  VolouxConfig,
  VolouxPreset,
} from "@voloux/ui/config";
export type { BootstrapIconName, IconProps, IconSize } from "@voloux/ui/primitives";
export type { BreakpointName, BreakpointState, VolouxProviderProps } from "@voloux/ui/surface";
export type {
  CompiledTokenSet,
  ContrastAuditEntry,
  SemanticTone,
  TonalRamp,
} from "@voloux/ui/tokens";
