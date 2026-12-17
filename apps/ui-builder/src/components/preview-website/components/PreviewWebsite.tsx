"use client";

import { useCallback, useMemo, useRef } from "react";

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
import { useMvcController } from "@voloux/ui/core";

import { ambientMeshBackground } from "../../../constants/ambient_mesh_background.ts";
import { sampleMedia } from "../../../constants/sample_media.ts";
import { SiteCollaborationSection } from "../../site-collaboration-section/index.ts";
import { SiteFormsSettingsSection } from "../../site-forms-settings-section/index.ts";
import { SiteHeroSection } from "../../site-hero-section/index.ts";
import { SiteMediaDocsSection } from "../../site-media-docs-section/index.ts";
import { SiteOperationsSection } from "../../site-operations-section/index.ts";
import { SitePlanningSection } from "../../site-planning-section/index.ts";
import { SiteWorkspaceSection } from "../../site-workspace-section/index.ts";
import { previewTocItems } from "../constants/preview_toc_items.ts";
import { previewViewportMaxWidth } from "../constants/preview_viewport_max_width.ts";
import { PreviewWebsiteController } from "../controllers/preview_website_controller.ts";

import type { CSSProperties, ReactElement } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

import type { SiteToastTrigger } from "../../../types/site_toast_trigger.ts";
import type { PreviewWebsiteProps } from "../types/preview_website_props.ts";
import type { PreviewWebsiteState } from "../types/preview_website_state.ts";

export function PreviewWebsite({ backdropMode, viewportMode }: PreviewWebsiteProps): ReactElement {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const resolvedScheme = useColorScheme();
  const resolvedConfig = useVolouxConfig();

  const [state, controller] = useMvcController<PreviewWebsiteState, PreviewWebsiteController>(
    () => new PreviewWebsiteController(),
  );

  const effectiveBackdrop = useMemo(
    () => PreviewWebsiteController.resolveEffectiveBackdrop(backdropMode, resolvedConfig),
    [backdropMode, resolvedConfig],
  );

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
      controller.triggerToast(title, description, tone);
    },
    [controller],
  );

  const jumpToSection = useCallback(
    (sectionId: string): void => {
      controller.jumpToSection(sectionId, scrollContainerRef.current);
    },
    [controller],
  );

  const handleInspectItem = useCallback(
    (title: string, details: string): void => {
      controller.inspectItem(title, details);
    },
    [controller],
  );

  const handleOpenLightbox = useCallback(
    (initialIndex: number): void => {
      controller.openLightbox(initialIndex);
    },
    [controller],
  );

  const maxWidthPx = previewViewportMaxWidth[viewportMode];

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

        {state.showBanner ? (
          <Banner
            tone="brand"
            title="Northstar 3.4 Live Showcase — All 126 Voloux components respond instantaneously to the left configuration panel."
            dismissible
            onDismiss={() => {
              controller.setShowBanner(false);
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
                    value={state.headerSearch}
                    onChange={(value) => {
                      controller.setHeaderSearch(value);
                    }}
                  />
                </div>
                <Tooltip content="Open Command Palette (⌘K)">
                  <IconButton
                    ariaLabel="Open command palette"
                    icon={<Icon name="command" size="sm" />}
                    emphasis="soft"
                    size="sm"
                    onPress={() => {
                      controller.setCommandOpen(true);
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
                    items={previewTocItems}
                    activeId={state.activeBottomTab}
                    onSelect={jumpToSection}
                  />
                  {!state.showBanner ? (
                    <Button
                      size="sm"
                      emphasis="ghost"
                      onPress={() => {
                        controller.setShowBanner(true);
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
                  controller.setCommandOpen(true);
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
                      activeId={state.activeBottomTab}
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
              controller.setCommandOpen(true);
            }}
          />
        </div>
      </div>

      {state.toasts.length > 0 ? (
        <Toast
          items={state.toasts.map((entry) => ({
            id: entry.id,
            title: entry.title,
            description: entry.description,
            tone: entry.tone,
            durationMs: 4000,
          }))}
          onDismiss={(id) => {
            controller.dismissToast(id);
          }}
        />
      ) : null}

      <CommandPalette
        open={state.commandOpen}
        onOpenChange={(open) => {
          controller.setCommandOpen(open);
        }}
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
        open={state.drawerState !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            controller.closeDrawer();
          }
        }}
        side="end"
        size="md"
        title={state.drawerState?.title ?? "Inspector"}
        description={state.drawerState?.details}
      >
        <Stack gap="4">
          <Text size="sm" muted>
            This slide-over Drawer renders through Voloux&apos;s portal layer and inherits the exact
            active theme tokens, surface optics, and spring animations from the left side panel.
          </Text>
          <Button
            onPress={() => {
              controller.acknowledgeDrawer();
            }}
          >
            Acknowledge & Close
          </Button>
        </Stack>
      </Drawer>

      <Lightbox
        open={state.lightboxOpen}
        onOpenChange={(open) => {
          controller.setLightboxOpen(open);
        }}
        items={[
          { src: sampleMedia.landscapePhoto, alt: "Coastal architecture illustration" },
          { src: sampleMedia.architecturePhoto, alt: "Northstar architecture showcase" },
          { src: sampleMedia.portraitPhoto, alt: "Studio editorial portrait study" },
        ]}
      />
    </div>
  );
}
