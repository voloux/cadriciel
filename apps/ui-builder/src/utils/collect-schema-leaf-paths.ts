import type { ConfigSchemaNode } from "@voloux/ui/config";

export function collectSchemaLeafPaths(node: ConfigSchemaNode, prefix = ""): readonly string[] {
  if (node.kind === "object") {
    const paths: string[] = [];
    for (const [key, child] of Object.entries(node.properties)) {
      const nextPrefix = prefix.length > 0 ? `${prefix}.${key}` : key;
      paths.push(...collectSchemaLeafPaths(child, nextPrefix));
    }
    return paths;
  }
  return prefix.length > 0 ? [prefix] : [];
}
