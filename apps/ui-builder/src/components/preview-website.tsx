"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Avatar,
  BackToTop,
  Badge,
  Banner,
  BottomTabBar,
  Breadcrumbs,
  Button,
  CommandPalette,
  Container,
  Divider,
  Drawer,
  FloatingActionButton,
  Icon,
  IconButton,
  Kbd,
  Lightbox,
  Link,
  SearchInput,
  SkipLink,
  Stack,
  StickyHeader,
  Surface,
  TableOfContents,
  Text,
  Toast,
  Tooltip,
  TopAppBar,
  useColorScheme,
  useVolouxConfig,
} from "@voloux/ui";

import { ambientMeshBackground } from "../constants/ambient-mesh-background";
import { sampleMedia } from "../constants/sample-media";
import { SiteCollaborationSection } from "./site-collaboration-section";
import { SiteFormsSettingsSection } from "./site-forms-settings-section";
import { SiteHeroSection } from "./site-hero-section";
import { SiteMediaDocsSection } from "./site-media-docs-section";
import { SiteOperationsSection } from "./site-operations-section";
import { SitePlanningSection } from "./site-planning-section";
import { SiteWorkspaceSection } from "./site-workspace-section";

import type { CSSProperties, ReactElement } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

import type { PreviewWebsiteProps } from "../types/preview-website-props";
import type { SiteToastTrigger } from "../types/site-toast-trigger";

interface LiveToast {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly tone: SemanticTone;
}

const TOC_ITEMS = [
  { id: "overview", label: "Overview", depth: 1 },
  { id: "workspace", label: "Workspace", depth: 1 },
  { id: "operations", label: "Operations", depth: 1 },
  { id: "planning", label: "Planning", depth: 1 },
  { id: "media", label: "Media & Docs", depth: 1 },
  { id: "forms", label: "Settings & Forms", depth: 1 },
  { id: "collaboration", label: "Collaboration & Plans", depth: 1 },
] as const;

const VIEWPORT_MAX_WIDTH: Readonly<
  Record<PreviewWebsiteProps["viewportMode"], number | undefined>
> = { full: undefined, desktop: 1280, tablet: 820, mobile: 412 };

export function PreviewWebsite({ backdropMode, viewportMode }: PreviewWebsiteProps): ReactElement {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const resolvedScheme = useColorScheme();
  const resolvedConfig = useVolouxConfig();

  const [showBanner, setShowBanner] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState("");
  const [activeBottomTab, setActiveBottomTab] = useState("overview");
  const [drawerState, setDrawerState] = useState<{
    readonly title: string;
    readonly details: string;
  } | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [toasts, setToasts] = useState<readonly LiveToast[]>([]);
  const toastCounterRef = useRef(0);

  const effectiveBackdrop: "canvas" | "ambient-mesh" = useMemo(() => {
    if (backdropMode === "auto") {
      const isTranslucent =
        resolvedConfig.preset === "liquid-glass" ||
        resolvedConfig.preset === "frosted-acrylic" ||
        resolvedConfig.surface.material === "liquid-glass" ||
        resolvedConfig.surface.material === "frosted";
      return isTranslucent ? "ambient-mesh" : "canvas";
    }
    return backdropMode;
  }, [backdropMode, resolvedConfig.preset, resolvedConfig.surface.material]);

  const canvasStyle: CSSProperties = useMemo(() => {
    if (effectiveBackdrop === "ambient-mesh") {
      return {
        backgroundImage:
          resolvedScheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        backgroundAttachment: "local",
        color: "var(--vx-fg)",
      };
    }
    return { backgroundColor: "var(--vx-canvas)", color: "var(--vx-fg)" };
  }, [effectiveBackdrop, resolvedScheme]);

  const triggerToast: SiteToastTrigger = useCallback(
    (title: string, description?: string, tone: SemanticTone = "brand"): void => {
      toastCounterRef.current += 1;
      const id = `toast-${toastCounterRef.current}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
    },
    [],
  );

  const jumpToSection = useCallback((sectionId: string): void => {
    setActiveBottomTab(sectionId);
    const container = scrollContainerRef.current;
    if (container === null) {
      return;
    }
    const target = container.querySelector<HTMLElement>(`#${sectionId}`);
    if (target !== null) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleInspectItem = useCallback((title: string, details: string): void => {
    setDrawerState({ title, details });
  }, []);

  const handleOpenLightbox = useCallback((_initialIndex: number): void => {
    setLightboxOpen(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    globalThis.addEventListener("keydown", handleKeyDown);
    return () => {
      globalThis.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const maxWidthPx = VIEWPORT_MAX_WIDTH[viewportMode];

  return (
    <div ref={scrollContainerRef} className="preview-scroll-pane" style={canvasStyle}>
      <div
        className={
          maxWidthPx !== undefined
            ? "preview-viewport-frame preview-viewport-constrained"
            : "preview-viewport-frame"
        }
        style={maxWidthPx !== undefined ? { maxWidth: maxWidthPx } : undefined}
      >
        <SkipLink
          label="Skip to Northstar main content"
          targetId="northstar-main"
          style={{ position: "absolute" }}
        />

        {showBanner ? (
          <Banner
            tone="brand"
            title="Northstar 3.4 Live Showcase — All 126 Voloux components respond instantaneously to the left configuration panel."
            dismissible
            onDismiss={() => {
              setShowBanner(false);
            }}
          />
        ) : null}

        <StickyHeader scrolled>
          <TopAppBar
            title="Northstar"
            subtitle="Unified Product Platform"
            ariaLabel="Northstar website header"
            leading={<Icon name="compass-fill" size="md" tone="brand" />}
            actions={
              <Stack direction="horizontal" align="center" gap="2" wrap>
                <div style={{ width: 200 }}>
                  <SearchInput
                    ariaLabel="Search platform"
                    placeholder="Search sections..."
                    shortcutHint="⌘K"
                    showShortcutBadge
                    value={headerSearch}
                    onChange={setHeaderSearch}
                  />
                </div>
                <Tooltip content="Open Command Palette (⌘K)">
                  <IconButton
                    ariaLabel="Open command palette"
                    icon={<Icon name="command" size="sm" />}
                    emphasis="soft"
                    size="sm"
                    onPress={() => {
                      setCommandOpen(true);
                    }}
                  />
                </Tooltip>
                <Tooltip content="Send live preview toast">
                  <IconButton
                    ariaLabel="Trigger live toast notification"
                    icon={<Icon name="bell" size="sm" />}
                    emphasis="soft"
                    size="sm"
                    onPress={() => {
                      triggerToast(
                        "Live Toast Notification",
                        `Using preset "${resolvedConfig.preset}" at position "${resolvedConfig.defaults.toast.position}".`,
                        "success",
                      );
                    }}
                  />
                </Tooltip>
                <Badge count={3} tone="danger" />
                <Avatar name="Maya Lin" src={sampleMedia.avatarMaya} presence="online" size="sm" />
                <Button
                  size="sm"
                  onPress={() => {
                    triggerToast(
                      "Workspace Ready",
                      "All 126 components synced to active configuration.",
                      "brand",
                    );
                  }}
                >
                  Deploy
                </Button>
              </Stack>
            }
          />
        </StickyHeader>

        <main id="northstar-main" style={{ paddingBlock: 24, paddingBottom: 48 }}>
          <Container maxWidth="xl">
            <Stack gap="6">
              <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
                <Breadcrumbs
                  items={[
                    { id: "home", label: "Northstar" },
                    { id: "platform", label: "Live Preview" },
                    { id: "preset", label: `Preset: ${resolvedConfig.preset}` },
                  ]}
                />
                <Stack direction="horizontal" align="center" gap="2">
                  <Text size="xs" muted>
                    Press
                  </Text>
                  <Kbd keys={["mod", "K"]} />
                  <Text size="xs" muted>
                    for quick jump
                  </Text>
                </Stack>
              </Stack>

              <Surface tier="base" radius="lg" padding="3">
                <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
                  <TableOfContents
                    items={TOC_ITEMS}
                    activeId={activeBottomTab}
                    onSelect={jumpToSection}
                  />
                  {!showBanner ? (
                    <Button
                      size="sm"
                      emphasis="ghost"
                      onPress={() => {
                        setShowBanner(true);
                      }}
                    >
                      Restore Banner
                    </Button>
                  ) : null}
                </Stack>
              </Surface>

              <SiteHeroSection
                onNotify={triggerToast}
                onOpenCommandPalette={() => {
                  setCommandOpen(true);
                }}
                onJumpToSection={jumpToSection}
              />

              <Divider />

              <SiteWorkspaceSection onNotify={triggerToast} onJumpToSection={jumpToSection} />

              <Divider />

              <SiteOperationsSection onNotify={triggerToast} onInspectItem={handleInspectItem} />

              <Divider />

              <SitePlanningSection onNotify={triggerToast} />

              <Divider />

              <SiteMediaDocsSection onNotify={triggerToast} onOpenLightbox={handleOpenLightbox} />

              <Divider />

              <SiteFormsSettingsSection onNotify={triggerToast} />

              <Divider />

              <SiteCollaborationSection
                onNotify={triggerToast}
                onOpenLightbox={handleOpenLightbox}
                onInspectItem={handleInspectItem}
              />

              <Divider />

              {/* Footer & Always-Visible Inline Toast Preview + Compact BottomTabBar */}
              <footer>
                <Surface tier="raised" radius="lg" padding="5">
                  <Stack gap="4">
                    <Stack direction="horizontal" align="center" justify="between" wrap gap="4">
                      <Stack gap="1">
                        <Stack direction="horizontal" align="center" gap="2">
                          <Icon name="compass-fill" size="sm" tone="brand" />
                          <Text weight="semibold">Northstar Platform · Built with @voloux/ui</Text>
                        </Stack>
                        <Text size="xs" muted>
                          All 126 components rendered live. Save or import your JSON config anytime
                          from the left side panel.
                        </Text>
                      </Stack>
                      <Stack direction="horizontal" align="center" gap="3" wrap>
                        <Link
                          href="#overview"
                          onPress={() => {
                            jumpToSection("overview");
                          }}
                        >
                          Overview
                        </Link>
                        <Link
                          href="#workspace"
                          onPress={() => {
                            jumpToSection("workspace");
                          }}
                        >
                          Workspace
                        </Link>
                        <Link
                          href="#forms"
                          onPress={() => {
                            jumpToSection("forms");
                          }}
                        >
                          Settings
                        </Link>
                        <Link
                          href="#collaboration"
                          onPress={() => {
                            jumpToSection("collaboration");
                          }}
                        >
                          Pricing
                        </Link>
                      </Stack>
                    </Stack>

                    <div style={{ position: "relative" }}>
                      <Toast
                        portalDisabled
                        title="Live Theme Synchronized"
                        description={`Active preset: ${resolvedConfig.preset} · Scheme: ${resolvedScheme} · Toast position: ${resolvedConfig.defaults.toast.position}`}
                        tone="success"
                        style={{ position: "static", maxWidth: "100%" }}
                      />
                    </div>

                    <BottomTabBar
                      activeId={activeBottomTab}
                      onSelect={jumpToSection}
                      items={[
                        {
                          id: "overview",
                          label: "Overview",
                          icon: <Icon name="house" size="sm" />,
                        },
                        {
                          id: "workspace",
                          label: "Workspace",
                          icon: <Icon name="graph-up" size="sm" />,
                        },
                        {
                          id: "operations",
                          label: "Board",
                          icon: <Icon name="kanban" size="sm" />,
                        },
                        { id: "forms", label: "Settings", icon: <Icon name="sliders" size="sm" /> },
                        {
                          id: "collaboration",
                          label: "Team",
                          icon: <Icon name="chat-dots" size="sm" />,
                        },
                      ]}
                    />
                  </Stack>
                </Surface>
              </footer>
            </Stack>
          </Container>
        </main>

        {/* Contained sticky floating controls anchored inside the right preview pane */}
        <div className="preview-floating-dock" aria-label="Quick page controls">
          <BackToTop
            visible
            style={{ position: "static" }}
            onPress={() => {
              scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
          <FloatingActionButton
            ariaLabel="Quick compose action"
            icon={<Icon name="plus-lg" size="md" />}
            style={{ position: "static" }}
            onPress={() => {
              setCommandOpen(true);
            }}
          />
        </div>
      </div>

      {/* Live portaled toasts triggered by interactive actions across the website */}
      {toasts.length > 0 ? (
        <Toast
          items={toasts.map((entry) => ({
            id: entry.id,
            title: entry.title,
            description: entry.description,
            tone: entry.tone,
            durationMs: 4000,
          }))}
          onDismiss={(id) => {
            setToasts((prev) => prev.filter((item) => item.id !== id));
          }}
        />
      ) : null}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onSelect={(item) => {
          jumpToSection(item.id);
        }}
        items={[
          { id: "overview", label: "Jump to Overview & Hero" },
          { id: "workspace", label: "Jump to Live Workspace & Charts" },
          { id: "operations", label: "Jump to Operations, DataTable & Kanban" },
          { id: "planning", label: "Jump to Release Planning & Calendar" },
          { id: "media", label: "Jump to Media Studio & Docs" },
          { id: "forms", label: "Jump to Workspace Settings & Forms" },
          { id: "collaboration", label: "Jump to Collaboration, Copilot & Pricing" },
        ]}
      />

      <Drawer
        open={drawerState !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDrawerState(null);
          }
        }}
        side="end"
        size="md"
        title={drawerState?.title ?? "Inspector"}
        description={drawerState?.details}
      >
        <Stack gap="4">
          <Text size="sm" muted>
            This slide-over Drawer renders through Voloux&apos;s portal layer and inherits the exact
            active theme tokens, surface optics, and spring animations from the left side panel.
          </Text>
          <Button
            onPress={() => {
              setDrawerState(null);
              triggerToast("Inspection Saved", "Recorded audit note.", "success");
            }}
          >
            Acknowledge & Close
          </Button>
        </Stack>
      </Drawer>

      <Lightbox
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        items={[
          { src: sampleMedia.landscapePhoto, alt: "Coastal architecture illustration" },
          { src: sampleMedia.architecturePhoto, alt: "Northstar architecture showcase" },
          { src: sampleMedia.portraitPhoto, alt: "Studio editorial portrait study" },
        ]}
      />
    </div>
  );
}
