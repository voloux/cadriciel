import { createHash } from "node:crypto";

import type { CloudMappingProfile } from "../types/cloud_mapping_profile.js";
import type { ProvisionerDriver } from "../types/provisioner_driver.js";
import type { RuntimeBindingManifest } from "../types/runtime_binding_manifest.js";
import type { TopologyManifest } from "../types/topology_manifest.js";

export class KubernetesProvisionerDriver implements ProvisionerDriver {
  readonly name = "kubernetes-crossplane";
  readonly #apiVersion: string;
  readonly #namespace: string | undefined;
  readonly #resourceRequests: { readonly cpu: string; readonly memory: string };
  readonly #resourceLimits: { readonly cpu: string; readonly memory: string };

  constructor(options?: {
    readonly apiVersion?: string | undefined;
    readonly namespace?: string | undefined;
    readonly resourceRequests?: {
      readonly cpu?: string | undefined;
      readonly memory?: string | undefined;
    };
    readonly resourceLimits?: {
      readonly cpu?: string | undefined;
      readonly memory?: string | undefined;
    };
  }) {
    this.#apiVersion = options?.apiVersion ?? "platform.voloux.dev/v1alpha1";
    this.#namespace = options?.namespace;
    this.#resourceRequests = Object.freeze({
      cpu: options?.resourceRequests?.cpu ?? "100m",
      memory: options?.resourceRequests?.memory ?? "128Mi",
    });
    this.#resourceLimits = Object.freeze({
      cpu: options?.resourceLimits?.cpu ?? "500m",
      memory: options?.resourceLimits?.memory ?? "512Mi",
    });
  }

  compile(
    manifest: TopologyManifest,
    profile: CloudMappingProfile,
  ): {
    readonly files: Readonly<Record<string, string>>;
    readonly bindingManifest: RuntimeBindingManifest;
  } {
    const docs: string[] = [];
    const bindings: Record<
      string,
      {
        readonly kind: string;
        readonly resourceId: string;
        readonly endpoint: string;
        readonly secretPath?: string;
      }
    > = {};

    const namespace = KubernetesProvisionerDriver.#toDns1123(
      this.#namespace ?? profile.environment,
    );
    const usedResourceNames = new Set<string>();
    const resourceIdByName = new Map<string, string>();
    const apiGroup = this.#apiVersion.includes("/")
      ? (this.#apiVersion.split("/")[0] ?? "platform.voloux.dev")
      : "platform.voloux.dev";

    for (const res of manifest.resources) {
      const resourceId = KubernetesProvisionerDriver.#toDns1123(
        `${manifest.serviceName}-${res.name}`,
        usedResourceNames,
      );
      resourceIdByName.set(res.name, resourceId);

      const safeKindPrefix = res.kind.replaceAll(/[^a-zA-Z0-9]/g, "");
      const claimKind = `${safeKindPrefix.charAt(0).toUpperCase()}${safeKindPrefix.slice(1)}Claim`;
      const override =
        profile.resourceOverrides !== undefined &&
        Object.hasOwn(profile.resourceOverrides, res.name)
          ? profile.resourceOverrides[res.name]
          : undefined;

      const labels: Record<string, string> = {
        ...profile.tags,
        "app.kubernetes.io/managed-by": "voloux",
        "app.kubernetes.io/part-of": manifest.serviceName,
        "voloux.dev/environment": profile.environment,
        "voloux.dev/resource-kind": res.kind,
      };

      const docLines: string[] = [
        `apiVersion: ${KubernetesProvisionerDriver.#quoteYamlString(this.#apiVersion)}`,
        `kind: ${KubernetesProvisionerDriver.#quoteYamlString(claimKind)}`,
        "metadata:",
        `  name: ${KubernetesProvisionerDriver.#quoteYamlString(resourceId)}`,
        `  namespace: ${KubernetesProvisionerDriver.#quoteYamlString(namespace)}`,
        "  labels:",
        ...KubernetesProvisionerDriver.#formatStringMapLines(labels, 4),
        "spec:",
        `  region: ${KubernetesProvisionerDriver.#quoteYamlString(profile.region)}`,
        "  securityContext:",
        "    runAsNonRoot: true",
        "    readOnlyRootFilesystem: true",
        "    allowPrivilegeEscalation: false",
        "    capabilities:",
        "      drop:",
        '        - "ALL"',
        "    seccompProfile:",
        '      type: "RuntimeDefault"',
        "  resources:",
        "    requests:",
        `      cpu: ${KubernetesProvisionerDriver.#quoteYamlString(this.#resourceRequests.cpu)}`,
        `      memory: ${KubernetesProvisionerDriver.#quoteYamlString(this.#resourceRequests.memory)}`,
        "    limits:",
        `      cpu: ${KubernetesProvisionerDriver.#quoteYamlString(this.#resourceLimits.cpu)}`,
        `      memory: ${KubernetesProvisionerDriver.#quoteYamlString(this.#resourceLimits.memory)}`,
        `  configJson: ${KubernetesProvisionerDriver.#quoteYamlString(JSON.stringify(res.config))}`,
      ];

      if (override !== undefined && Object.keys(override).length > 0) {
        docLines.push("  overrides:");
        docLines.push(...KubernetesProvisionerDriver.#formatYamlObjectLines(override, 4));
      }

      docs.push(docLines.join("\n"));

      bindings[res.name] = {
        kind: res.kind,
        resourceId,
        endpoint: `${resourceId}.${namespace}.svc.cluster.local`,
        secretPath: `secret://${namespace}/${resourceId}`,
      };
    }

    const policiesByPrincipal = new Map<
      string,
      Array<{
        readonly resourceName: string;
        readonly resourceKind: string;
        readonly actions: readonly string[];
      }>
    >();
    for (const policy of manifest.iamPolicies) {
      let group = policiesByPrincipal.get(policy.principal);
      if (group === undefined) {
        group = [];
        policiesByPrincipal.set(policy.principal, group);
      }
      group.push({
        resourceName: policy.resourceName,
        resourceKind: policy.resourceKind,
        actions: policy.actions,
      });
    }

    const usedPrincipalNames = new Set<string>();
    for (const [principal, policies] of policiesByPrincipal.entries()) {
      const saName = KubernetesProvisionerDriver.#toDns1123(principal, usedPrincipalNames);
      const roleName = KubernetesProvisionerDriver.#toDns1123(`${saName}-role`);
      const bindingName = KubernetesProvisionerDriver.#toDns1123(`${saName}-binding`);
      const rbacLabels: Record<string, string> = {
        ...profile.tags,
        "app.kubernetes.io/managed-by": "voloux",
        "app.kubernetes.io/part-of": manifest.serviceName,
        "voloux.dev/principal": principal,
      };

      docs.push(
        [
          'apiVersion: "v1"',
          'kind: "ServiceAccount"',
          "metadata:",
          `  name: ${KubernetesProvisionerDriver.#quoteYamlString(saName)}`,
          `  namespace: ${KubernetesProvisionerDriver.#quoteYamlString(namespace)}`,
          "  labels:",
          ...KubernetesProvisionerDriver.#formatStringMapLines(rbacLabels, 4),
          "automountServiceAccountToken: false",
        ].join("\n"),
      );

      const roleLines: string[] = [
        'apiVersion: "rbac.authorization.k8s.io/v1"',
        'kind: "Role"',
        "metadata:",
        `  name: ${KubernetesProvisionerDriver.#quoteYamlString(roleName)}`,
        `  namespace: ${KubernetesProvisionerDriver.#quoteYamlString(namespace)}`,
        "  labels:",
        ...KubernetesProvisionerDriver.#formatStringMapLines(rbacLabels, 4),
        "rules:",
      ];
      for (const policy of policies) {
        const targetResourceId =
          resourceIdByName.get(policy.resourceName) ??
          KubernetesProvisionerDriver.#toDns1123(`${manifest.serviceName}-${policy.resourceName}`);
        const pluralResource = `${policy.resourceKind.toLowerCase()}claims`;
        roleLines.push(
          "  - apiGroups:",
          `      - ${KubernetesProvisionerDriver.#quoteYamlString(apiGroup)}`,
          "    resources:",
          `      - ${KubernetesProvisionerDriver.#quoteYamlString(pluralResource)}`,
          "    resourceNames:",
          `      - ${KubernetesProvisionerDriver.#quoteYamlString(targetResourceId)}`,
          "    verbs:",
          ...policy.actions.map(
            (action) => `      - ${KubernetesProvisionerDriver.#quoteYamlString(action)}`,
          ),
        );
      }
      docs.push(roleLines.join("\n"));

      docs.push(
        [
          'apiVersion: "rbac.authorization.k8s.io/v1"',
          'kind: "RoleBinding"',
          "metadata:",
          `  name: ${KubernetesProvisionerDriver.#quoteYamlString(bindingName)}`,
          `  namespace: ${KubernetesProvisionerDriver.#quoteYamlString(namespace)}`,
          "  labels:",
          ...KubernetesProvisionerDriver.#formatStringMapLines(rbacLabels, 4),
          "subjects:",
          '  - kind: "ServiceAccount"',
          `    name: ${KubernetesProvisionerDriver.#quoteYamlString(saName)}`,
          `    namespace: ${KubernetesProvisionerDriver.#quoteYamlString(namespace)}`,
          "roleRef:",
          '  apiGroup: "rbac.authorization.k8s.io"',
          '  kind: "Role"',
          `  name: ${KubernetesProvisionerDriver.#quoteYamlString(roleName)}`,
        ].join("\n"),
      );
    }

    const unsigned = {
      serviceName: manifest.serviceName,
      environment: profile.environment,
      cloud: "kubernetes",
      bindings,
    };
    const bindingManifest: RuntimeBindingManifest = Object.freeze({
      ...unsigned,
      signatureSha256: createHash("sha256").update(JSON.stringify(unsigned)).digest("hex"),
    });

    return {
      files: {
        "crossplane-claims.yaml": docs.join("\n---\n"),
        "bindings.manifest.json": JSON.stringify(bindingManifest, null, 2),
      },
      bindingManifest,
    };
  }

  static #toDns1123(raw: string, used?: Set<string>): string {
    let base = raw
      .toLowerCase()
      .replaceAll(/[^a-z0-9-]+/g, "-")
      .replaceAll(/-+/g, "-")
      .replaceAll(/^-+|-+$/g, "");
    if (base.length === 0) {
      base = "resource";
    }
    if (base.length > 63) {
      base = base.slice(0, 63).replaceAll(/-+$/g, "");
      if (base.length === 0) {
        base = "resource";
      }
    }
    if (used === undefined) {
      return base;
    }
    if (!used.has(base)) {
      used.add(base);
      return base;
    }
    let suffix = 2;
    let candidate = KubernetesProvisionerDriver.#withSuffix(base, suffix);
    while (used.has(candidate)) {
      suffix += 1;
      candidate = KubernetesProvisionerDriver.#withSuffix(base, suffix);
    }
    used.add(candidate);
    return candidate;
  }

  static #withSuffix(base: string, suffix: number): string {
    const tail = `-${suffix}`;
    const maxBase = Math.max(1, 63 - tail.length);
    const trimmed = base.slice(0, maxBase).replaceAll(/-+$/g, "");
    return `${trimmed.length === 0 ? "r" : trimmed}${tail}`;
  }

  static #quoteYamlString(value: string): string {
    return JSON.stringify(value);
  }

  static #formatStringMapLines(map: Readonly<Record<string, string>>, indent: number): string[] {
    const pad = " ".repeat(indent);
    return Object.entries(map)
      .toSorted(([left], [right]) => KubernetesProvisionerDriver.#compareCodeUnit(left, right))
      .map(
        ([key, val]) =>
          `${pad}${KubernetesProvisionerDriver.#quoteYamlString(key)}: ${KubernetesProvisionerDriver.#quoteYamlString(val)}`,
      );
  }

  static #formatYamlScalar(value: unknown): string {
    if (value === null || value === undefined) {
      return "null";
    }
    if (typeof value === "string") {
      return KubernetesProvisionerDriver.#quoteYamlString(value);
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? String(value) : "null";
    }
    if (typeof value === "boolean") {
      return value ? "true" : "false";
    }
    return KubernetesProvisionerDriver.#quoteYamlString(JSON.stringify(value));
  }

  static #formatYamlObjectLines(obj: Readonly<Record<string, unknown>>, indent: number): string[] {
    const pad = " ".repeat(indent);
    const lines: string[] = [];
    const entries = Object.entries(obj)
      .filter(([, nested]) => nested !== undefined)
      .toSorted(([left], [right]) => KubernetesProvisionerDriver.#compareCodeUnit(left, right));

    for (const [key, nested] of entries) {
      const quotedKey = KubernetesProvisionerDriver.#quoteYamlString(key);
      if (Array.isArray(nested)) {
        if (nested.length === 0) {
          lines.push(`${pad}${quotedKey}: []`);
        } else {
          lines.push(`${pad}${quotedKey}:`);
          lines.push(...KubernetesProvisionerDriver.#formatYamlArrayLines(nested, indent + 2));
        }
      } else if (typeof nested === "object" && nested !== null) {
        const nestedObj = { ...nested };
        if (Object.keys(nestedObj).length === 0) {
          lines.push(`${pad}${quotedKey}: {}`);
        } else {
          lines.push(`${pad}${quotedKey}:`);
          lines.push(...KubernetesProvisionerDriver.#formatYamlObjectLines(nestedObj, indent + 2));
        }
      } else {
        lines.push(`${pad}${quotedKey}: ${KubernetesProvisionerDriver.#formatYamlScalar(nested)}`);
      }
    }
    return lines;
  }

  static #formatYamlArrayLines(items: readonly unknown[], indent: number): string[] {
    const pad = " ".repeat(indent);
    const lines: string[] = [];
    for (const item of items) {
      if (Array.isArray(item)) {
        if (item.length === 0) {
          lines.push(`${pad}- []`);
        } else {
          lines.push(`${pad}-`);
          lines.push(...KubernetesProvisionerDriver.#formatYamlArrayLines(item, indent + 2));
        }
      } else if (typeof item === "object" && item !== null) {
        const nestedObj = { ...item };
        if (Object.keys(nestedObj).length === 0) {
          lines.push(`${pad}- {}`);
        } else {
          lines.push(`${pad}-`);
          lines.push(...KubernetesProvisionerDriver.#formatYamlObjectLines(nestedObj, indent + 2));
        }
      } else {
        lines.push(`${pad}- ${KubernetesProvisionerDriver.#formatYamlScalar(item)}`);
      }
    }
    return lines;
  }

  static #compareCodeUnit(left: string, right: string): number {
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  }
}
