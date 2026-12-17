import type { OperationsFilterFacets } from "../types/operations_filter_facets.ts";

export const operationsFilterFacets: OperationsFilterFacets = [
  { id: "status", label: "Status", options: ["Healthy", "Deploying", "Degraded"] },
  {
    id: "region",
    label: "Region",
    options: ["us-east-1", "eu-central-1", "us-west-2", "ap-east-1"],
  },
];
