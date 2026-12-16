"use client";

import { useState } from "react";

import {
  ActionSheet,
  AlertDialog,
  BottomSheet,
  Button,
  Card,
  ChatComposer,
  ChatThread,
  CommentThread,
  ContextMenu,
  DropdownMenu,
  Grid,
  Heading,
  Icon,
  Modal,
  NotificationCenter,
  Popover,
  PricingTable,
  Stack,
  StreamingMessage,
  Surface,
  Text,
} from "@voloux/ui";

import type { ComponentProps, ReactElement } from "react";

import type { SiteCollaborationSectionProps } from "../types/site-collaboration-section-props";

type ChatMessage = ComponentProps<typeof ChatThread>["messages"][number];

const INITIAL_MESSAGES: readonly ChatMessage[] = [
  {
    id: "m1",
    senderId: "maya",
    senderName: "Maya Lin",
    body: "Just switched the workspace preset to Liquid Glass — specular rims look super crisp.",
    timestamp: "10:12",
    isCurrentUser: false,
  },
  {
    id: "m2",
    senderId: "me",
    senderName: "You",
    body: "Confirmed — all 32 light and dark contrast pairs passed APCA strict mode.",
    timestamp: "10:14",
    isCurrentUser: true,
  },
];

export function SiteCollaborationSection({
  onNotify,
  onOpenLightbox,
  onInspectItem,
}: SiteCollaborationSectionProps): ReactElement {
  const [messages, setMessages] = useState<readonly ChatMessage[]>(INITIAL_MESSAGES);
  const [modalOpen, setModalOpen] = useState(false);
  const [alertDialogOpen, setAlertDialogOpen] = useState(false);
  const [bottomSheetOpen, setBottomSheetOpen] = useState(false);
  const [actionSheetOpen, setActionSheetOpen] = useState(false);

  return (
    <section id="collaboration" aria-label="Collaboration, AI copilot, pricing, and overlays">
      <Stack gap="4">
        <Stack gap="1">
          <Heading level={2}>Collaboration, AI Copilot & Plans</Heading>
          <Text size="sm" muted>
            Live team messaging, AI streaming answers, design comments, notification inbox, pricing
            tiers, and every modal/sheet/menu overlay.
          </Text>
        </Stack>

        <Grid minColumnWidth={320} gap="4">
          <Card header="Live Engineering Channel">
            <Stack gap="3">
              <ChatThread messages={messages} />
              <ChatComposer
                onSend={(body) => {
                  const trimmed = body.trim();
                  if (trimmed.length === 0) {
                    return;
                  }
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: `m-${prev.length + 1}`,
                      senderId: "me",
                      senderName: "You",
                      body: trimmed,
                      timestamp: "Just now",
                      isCurrentUser: true,
                    },
                  ]);
                  onNotify("Message Sent", "Posted to #platform-release channel.", "brand");
                }}
              />
            </Stack>
          </Card>

          <Card header="Northstar AI Review Copilot">
            <Stack gap="4">
              <StreamingMessage
                content="Analyzed your active Voloux configuration across all 126 components. Concentric radius propagation, focus ring contrast, and motion spring damping are balanced for both desktop pointer and touch interactions."
                citations={[
                  { id: "cit-1", label: "voloux.config.json", title: "Schema v1.0" },
                  { id: "cit-2", label: "APCA Contrast Report", title: "32/32 pairs" },
                ]}
                toolCalls={[
                  { id: "tc-1", name: "auditTokenContrast", status: "complete" },
                  { id: "tc-2", name: "verifyConcentricRadii", status: "complete" },
                ]}
              />
              <CommentThread
                comments={[
                  {
                    id: "cm-1",
                    author: "Liam O'Connor",
                    body: "Pill buttons paired with subtle outline cards feel great on Editorial and Apple themes.",
                    timestamp: "8m ago",
                  },
                  {
                    id: "cm-2",
                    author: "Priya Kapoor",
                    body: "Verified RTL mirroring on breadcrumbs, stepper, and data table headers.",
                    timestamp: "3m ago",
                  },
                ]}
              />
            </Stack>
          </Card>
        </Grid>

        <Card header="Notification Center">
          <NotificationCenter
            items={[
              {
                id: "n-1",
                title: "Production rollout completed",
                description: "Northstar v3.4.2 promoted across all 4 regional clusters.",
                category: "Deployments",
                timestamp: "4m ago",
                read: false,
                tone: "success",
              },
              {
                id: "n-2",
                title: "Contrast audit verified",
                description: "All light and dark semantic ramps meet target contrast.",
                category: "Quality",
                timestamp: "18m ago",
                read: false,
                tone: "info",
              },
              {
                id: "n-3",
                title: "Webhook latency spike mitigated",
                description: "Autoscaler added 2 workers in us-west-2 automatically.",
                category: "Alerts",
                timestamp: "1h ago",
                read: true,
                tone: "warning",
              },
            ]}
          />
        </Card>

        <Card header="Interactive Overlays & Context Surfaces">
          <Stack gap="4">
            <Text size="sm" muted>
              Trigger any overlay below to verify backdrop blur, spring entrances, z-index layering,
              and adaptive presentation settings from the left panel.
            </Text>
            <Stack direction="horizontal" align="center" gap="2" wrap>
              <Button
                onPress={() => {
                  setModalOpen(true);
                }}
              >
                Open Modal
              </Button>
              <Button
                emphasis="outline"
                tone="danger"
                onPress={() => {
                  setAlertDialogOpen(true);
                }}
              >
                Open AlertDialog
              </Button>
              <Button
                emphasis="soft"
                onPress={() => {
                  onInspectItem(
                    "Workspace Configuration Inspector",
                    "Live slide-over Drawer honoring surface optics, border style, and motion profile.",
                  );
                }}
              >
                Open Drawer
              </Button>
              <Button
                emphasis="soft"
                onPress={() => {
                  setBottomSheetOpen(true);
                }}
              >
                Open BottomSheet
              </Button>
              <Button
                emphasis="soft"
                onPress={() => {
                  setActionSheetOpen(true);
                }}
              >
                Open ActionSheet
              </Button>
              <Button
                emphasis="soft"
                onPress={() => {
                  onOpenLightbox(0);
                }}
              >
                Open Lightbox
              </Button>
              <Popover trigger="Open Popover">
                <Stack gap="2">
                  <Text size="sm" weight="semibold">
                    Quick Workspace Info
                  </Text>
                  <Text size="xs" muted>
                    Portaled popovers inherit the exact active preset, scheme, and direction tokens.
                  </Text>
                </Stack>
              </Popover>
              <DropdownMenu
                trigger="Quick Menu"
                items={[
                  {
                    id: "dup",
                    label: "Duplicate Workspace",
                    onSelect: () => {
                      onNotify("Workspace Duplicated", "Created Northstar Copy.", "info");
                    },
                  },
                  {
                    id: "share",
                    label: "Copy Invite Link",
                    onSelect: () => {
                      onNotify("Invite Copied", "Workspace link copied to clipboard.", "success");
                    },
                  },
                  {
                    id: "archive",
                    label: "Archive Sandbox",
                    onSelect: () => {
                      onNotify("Sandbox Archived", "Moved to archived workspaces.", "warning");
                    },
                  },
                ]}
              />
            </Stack>

            <ContextMenu
              trigger={
                <Surface tier="recessed" padding="4" radius="md">
                  <Stack direction="horizontal" align="center" gap="3">
                    <Icon name="mouse2" size="md" tone="brand" />
                    <Stack gap="1">
                      <Text size="sm" weight="semibold">
                        Right-click (context menu) interactive surface
                      </Text>
                      <Text size="xs" muted>
                        Right-click anywhere on this surface to open a Voloux ContextMenu.
                      </Text>
                    </Stack>
                  </Stack>
                </Surface>
              }
              items={[
                {
                  id: "inspect",
                  label: "Inspect Surface Tokens",
                  onSelect: () => {
                    onInspectItem("Surface Token Inspector", "Opened from ContextMenu action.");
                  },
                },
                {
                  id: "toast",
                  label: "Send Test Toast",
                  onSelect: () => {
                    onNotify("Context Action", "Triggered via ContextMenu.", "brand");
                  },
                },
              ]}
            />
          </Stack>
        </Card>

        <Card header="Transparent Platform Pricing">
          <PricingTable
            tiers={[
              {
                id: "starter",
                name: "Starter",
                monthlyPrice: 0,
                annualPrice: 0,
                features: [
                  { label: "All 126 UI components" },
                  { label: "16 built-in visual presets" },
                  { label: "JSON schema validator" },
                ],
              },
              {
                id: "pro",
                name: "Pro Team",
                monthlyPrice: 49,
                annualPrice: 39,
                features: [
                  { label: "Everything in Starter" },
                  { label: "Multi-region edge sync" },
                  { label: "Automated APCA contrast CI" },
                  { label: "AI review copilot" },
                ],
              },
              {
                id: "enterprise",
                name: "Enterprise",
                monthlyPrice: 149,
                annualPrice: 119,
                features: [
                  { label: "Dedicated VPC & SAML SSO" },
                  { label: "Custom brand token pipelines" },
                  { label: "99.995% uptime SLA" },
                ],
              },
            ]}
          />
        </Card>
      </Stack>

      <Modal open={modalOpen} onOpenChange={setModalOpen} title="Workspace Configuration Summary">
        <Stack gap="4">
          <Text size="sm" muted>
            Modals automatically inherit your active backdrop blur, corner radius, border optics,
            and spring physics from the left panel.
          </Text>
          <Stack direction="horizontal" justify="end" gap="2">
            <Button
              emphasis="outline"
              onPress={() => {
                setModalOpen(false);
              }}
            >
              Close
            </Button>
            <Button
              onPress={() => {
                setModalOpen(false);
                onNotify("Modal Confirmed", "Saved modal configuration changes.", "success");
              }}
            >
              Confirm Changes
            </Button>
          </Stack>
        </Stack>
      </Modal>

      <AlertDialog
        open={alertDialogOpen}
        onOpenChange={setAlertDialogOpen}
        title="Archive Production Sandbox?"
        description="This action pauses live webhook delivery for this sandbox. You can restore it anytime from Settings."
        onConfirm={() => {
          setAlertDialogOpen(false);
          onNotify("Sandbox Archived", "Archived production sandbox safely.", "warning");
        }}
      />

      <BottomSheet
        open={bottomSheetOpen}
        onOpenChange={setBottomSheetOpen}
        title="Quick Share Workspace"
      >
        <Stack gap="3">
          <Text size="sm" muted>
            Share a live preview link or export your current theme JSON for teammates.
          </Text>
          <Button
            onPress={() => {
              setBottomSheetOpen(false);
              onNotify("Link Copied", "Copied shareable preview link.", "success");
            }}
          >
            Copy Share Link
          </Button>
        </Stack>
      </BottomSheet>

      <ActionSheet
        open={actionSheetOpen}
        onOpenChange={setActionSheetOpen}
        actions={[
          {
            id: "export-css",
            label: "Export Compiled CSS",
            onPress: () => {
              setActionSheetOpen(false);
              onNotify("CSS Exported", "Open JSON & Audit tab on the left for full CSS.", "info");
            },
          },
          {
            id: "share-team",
            label: "Share With Design Team",
            onPress: () => {
              setActionSheetOpen(false);
              onNotify("Shared", "Sent workspace snapshot to design team.", "success");
            },
          },
        ]}
      />
    </section>
  );
}
