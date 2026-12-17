import type { WorkspaceKeyValueItems } from "../types/workspace_key_value_items.ts";

export const workspaceClusterMetadata: WorkspaceKeyValueItems = [
  {
    key: "cluster",
    label: "Primary Region",
    value: "ns-prod-us-east-01",
    badge: "Healthy",
    badgeTone: "success",
    copyable: true,
    copyValue: "ns-prod-us-east-01",
  },
  {
    key: "failover",
    label: "Failover Region",
    value: "eu-central-1 (Frankfurt)",
    badge: "Warm",
    badgeTone: "info",
  },
  {
    key: "version",
    label: "Edge Runtime",
    value: "v3.4.2-stable",
    badge: "Current",
    badgeTone: "brand",
  },
  { key: "sla", label: "30-Day Uptime", value: "99.996%", badge: "SLA Met", badgeTone: "success" },
];
