import type { OperationsServiceRow } from "../types/operations_service_row.ts";

export const operationsServiceRows: readonly OperationsServiceRow[] = [
  {
    id: "dep-104",
    service: "Edge Token Compiler",
    region: "us-east-1",
    status: "Healthy",
    latency: "12 ms",
    owner: "Design Platform",
  },
  {
    id: "dep-105",
    service: "Realtime Sync Gateway",
    region: "eu-central-1",
    status: "Healthy",
    latency: "16 ms",
    owner: "Core Runtime",
  },
  {
    id: "dep-106",
    service: "Billing Webhook Worker",
    region: "us-west-2",
    status: "Degraded",
    latency: "74 ms",
    owner: "Revenue Infra",
  },
  {
    id: "dep-107",
    service: "AI Assistant Router",
    region: "ap-east-1",
    status: "Deploying",
    latency: "28 ms",
    owner: "Applied AI",
  },
  {
    id: "dep-108",
    service: "Identity Broker",
    region: "us-east-1",
    status: "Healthy",
    latency: "11 ms",
    owner: "Security",
  },
];
