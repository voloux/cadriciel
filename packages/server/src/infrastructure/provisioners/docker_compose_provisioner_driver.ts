import { createHash } from "node:crypto";

import type { CloudMappingProfile } from "../types/cloud_mapping_profile.js";
import type { ProvisionerDriver } from "../types/provisioner_driver.js";
import type { RuntimeBindingManifest } from "../types/runtime_binding_manifest.js";
import type { TopologyManifest } from "../types/topology_manifest.js";

export class DockerComposeProvisionerDriver implements ProvisionerDriver {
  readonly name = "docker-compose";
  readonly #images: Readonly<Record<string, string>> | undefined;
  readonly #securityHardening: {
    readonly enabled: boolean;
    readonly noNewPrivileges: boolean;
    readonly readOnly: boolean;
    readonly memoryLimit: string;
    readonly cpuLimit: string;
    readonly includeHealthcheck: boolean;
  };

  constructor(options?: {
    readonly images?: Readonly<Record<string, string>> | undefined;
    readonly securityHardening?:
      | boolean
      | {
          readonly noNewPrivileges?: boolean | undefined;
          readonly readOnly?: boolean | undefined;
          readonly memoryLimit?: string | undefined;
          readonly cpuLimit?: string | undefined;
          readonly includeHealthcheck?: boolean | undefined;
        }
      | undefined;
  }) {
    this.#images = options?.images === undefined ? undefined : Object.freeze({ ...options.images });
    if (options?.securityHardening === false) {
      this.#securityHardening = Object.freeze({
        enabled: false,
        noNewPrivileges: false,
        readOnly: false,
        memoryLimit: "512M",
        cpuLimit: "0.50",
        includeHealthcheck: false,
      });
    } else if (typeof options?.securityHardening === "object") {
      this.#securityHardening = Object.freeze({
        enabled: true,
        noNewPrivileges: options.securityHardening.noNewPrivileges ?? true,
        readOnly: options.securityHardening.readOnly ?? true,
        memoryLimit: options.securityHardening.memoryLimit ?? "512M",
        cpuLimit: options.securityHardening.cpuLimit ?? "0.50",
        includeHealthcheck: options.securityHardening.includeHealthcheck ?? true,
      });
    } else {
      this.#securityHardening = Object.freeze({
        enabled: true,
        noNewPrivileges: true,
        readOnly: true,
        memoryLimit: "512M",
        cpuLimit: "0.50",
        includeHealthcheck: true,
      });
    }
  }

  compile(
    manifest: TopologyManifest,
    profile: CloudMappingProfile,
  ): {
    readonly files: Readonly<Record<string, string>>;
    readonly bindingManifest: RuntimeBindingManifest;
  } {
    const lines: string[] = ["services:"];
    const bindings: Record<
      string,
      { readonly kind: string; readonly resourceId: string; readonly endpoint: string }
    > = {};
    const usedServiceNames = new Set<string>();

    for (const res of manifest.resources) {
      const serviceKey = DockerComposeProvisionerDriver.#allocateServiceKey(
        res.name,
        usedServiceNames,
      );
      const image = this.#resolveImage(res.name, res.kind);
      const override =
        profile.resourceOverrides !== undefined &&
        Object.hasOwn(profile.resourceOverrides, res.name)
          ? profile.resourceOverrides[res.name]
          : undefined;

      lines.push(
        `  ${DockerComposeProvisionerDriver.#quoteYamlString(serviceKey)}:`,
        `    image: ${DockerComposeProvisionerDriver.#quoteYamlString(image)}`,
      );

      const labels: Record<string, string> = {
        ...profile.tags,
        "voloux.service": manifest.serviceName,
        "voloux.environment": profile.environment,
        "voloux.resource.kind": res.kind,
        "voloux.resource.name": res.name,
      };
      lines.push("    labels:");
      for (const [labelKey, labelVal] of Object.entries(labels).toSorted(([left], [right]) =>
        DockerComposeProvisionerDriver.#compareCodeUnit(left, right),
      )) {
        lines.push(
          `      ${DockerComposeProvisionerDriver.#quoteYamlString(labelKey)}: ${DockerComposeProvisionerDriver.#quoteYamlString(labelVal)}`,
        );
      }

      if (this.#securityHardening.enabled) {
        if (this.#securityHardening.noNewPrivileges) {
          lines.push("    security_opt:", '      - "no-new-privileges:true"');
        }
        if (this.#securityHardening.readOnly) {
          lines.push("    read_only: true");
        }
        if (this.#securityHardening.includeHealthcheck) {
          const testCmd = DockerComposeProvisionerDriver.#defaultHealthcheckCommand(res.kind);
          lines.push(
            "    healthcheck:",
            `      test: [${testCmd.map((part) => DockerComposeProvisionerDriver.#quoteYamlString(part)).join(", ")}]`,
            '      interval: "15s"',
            '      timeout: "5s"',
            "      retries: 3",
          );
        }
        lines.push(
          "    deploy:",
          "      resources:",
          "        limits:",
          `          cpus: ${DockerComposeProvisionerDriver.#quoteYamlString(this.#securityHardening.cpuLimit)}`,
          `          memory: ${DockerComposeProvisionerDriver.#quoteYamlString(this.#securityHardening.memoryLimit)}`,
        );
      }

      if (Object.keys(res.config).length > 0) {
        lines.push("    x-voloux-config:");
        lines.push(...DockerComposeProvisionerDriver.#formatYamlObjectLines(res.config, 6));
      }

      if (override !== undefined && Object.keys(override).length > 0) {
        lines.push("    x-voloux-overrides:");
        lines.push(...DockerComposeProvisionerDriver.#formatYamlObjectLines(override, 6));
      }

      bindings[res.name] = {
        kind: res.kind,
        resourceId: `local-${serviceKey}`,
        endpoint: `localhost:${serviceKey}`,
      };
    }

    const unsigned = {
      serviceName: manifest.serviceName,
      environment: profile.environment,
      cloud: "local",
      bindings,
    };
    const bindingManifest: RuntimeBindingManifest = Object.freeze({
      ...unsigned,
      signatureSha256: createHash("sha256").update(JSON.stringify(unsigned)).digest("hex"),
    });

    return {
      files: {
        "docker-compose.yml": `${lines.join("\n")}\n`,
        "bindings.manifest.json": JSON.stringify(bindingManifest, null, 2),
      },
      bindingManifest,
    };
  }

  #resolveImage(resourceName: string, kind: string): string {
    if (this.#images !== undefined && Object.hasOwn(this.#images, resourceName)) {
      const byName = this.#images[resourceName];
      if (byName !== undefined && byName.trim().length > 0) {
        return byName;
      }
    }
    if (this.#images !== undefined && Object.hasOwn(this.#images, kind)) {
      const byKind = this.#images[kind];
      if (byKind !== undefined && byKind.trim().length > 0) {
        return byKind;
      }
    }
    return DockerComposeProvisionerDriver.#defaultImage(kind);
  }

  static #defaultImage(kind: string): string {
    switch (kind) {
      case "database": {
        return "postgres:17-alpine";
      }
      case "cache": {
        return "valkey/valkey:8-alpine";
      }
      case "queue":
      case "topic": {
        return "nats:2.10-alpine";
      }
      case "bucket": {
        return "minio/minio:RELEASE.2025-02-07T23-21-09Z";
      }
      default: {
        return "alpine:3.21";
      }
    }
  }

  static #defaultHealthcheckCommand(kind: string): readonly string[] {
    switch (kind) {
      case "database": {
        return ["CMD-SHELL", "pg_isready -U postgres"];
      }
      case "cache": {
        return ["CMD", "valkey-cli", "ping"];
      }
      case "bucket": {
        return ["CMD", "mc", "ready", "local"];
      }
      default: {
        return ["CMD", "true"];
      }
    }
  }

  static #allocateServiceKey(raw: string, used: Set<string>): string {
    let sanitized = raw.replaceAll(/[^a-zA-Z0-9._-]/g, "-").replaceAll(/^-+|-+$/g, "");
    if (sanitized.length === 0) {
      sanitized = "service";
    }
    if (!used.has(sanitized)) {
      used.add(sanitized);
      return sanitized;
    }
    let suffix = 2;
    while (used.has(`${sanitized}-${suffix}`)) {
      suffix += 1;
    }
    const unique = `${sanitized}-${suffix}`;
    used.add(unique);
    return unique;
  }

  static #quoteYamlString(value: string): string {
    return JSON.stringify(value);
  }

  static #formatYamlScalar(value: unknown): string {
    if (value === null || value === undefined) {
      return "null";
    }
    if (typeof value === "string") {
      return DockerComposeProvisionerDriver.#quoteYamlString(value);
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? String(value) : "null";
    }
    if (typeof value === "boolean") {
      return value ? "true" : "false";
    }
    return DockerComposeProvisionerDriver.#quoteYamlString(JSON.stringify(value));
  }

  static #formatYamlObjectLines(obj: Readonly<Record<string, unknown>>, indent: number): string[] {
    const pad = " ".repeat(indent);
    const lines: string[] = [];
    const entries = Object.entries(obj)
      .filter(([, nested]) => nested !== undefined)
      .toSorted(([left], [right]) => DockerComposeProvisionerDriver.#compareCodeUnit(left, right));

    for (const [key, nested] of entries) {
      const quotedKey = DockerComposeProvisionerDriver.#quoteYamlString(key);
      if (Array.isArray(nested)) {
        if (nested.length === 0) {
          lines.push(`${pad}${quotedKey}: []`);
        } else {
          lines.push(`${pad}${quotedKey}:`);
          lines.push(...DockerComposeProvisionerDriver.#formatYamlArrayLines(nested, indent + 2));
        }
      } else if (typeof nested === "object" && nested !== null) {
        const nestedObj = { ...nested };
        if (Object.keys(nestedObj).length === 0) {
          lines.push(`${pad}${quotedKey}: {}`);
        } else {
          lines.push(`${pad}${quotedKey}:`);
          lines.push(
            ...DockerComposeProvisionerDriver.#formatYamlObjectLines(nestedObj, indent + 2),
          );
        }
      } else {
        lines.push(
          `${pad}${quotedKey}: ${DockerComposeProvisionerDriver.#formatYamlScalar(nested)}`,
        );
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
          lines.push(...DockerComposeProvisionerDriver.#formatYamlArrayLines(item, indent + 2));
        }
      } else if (typeof item === "object" && item !== null) {
        const nestedObj = { ...item };
        if (Object.keys(nestedObj).length === 0) {
          lines.push(`${pad}- {}`);
        } else {
          lines.push(`${pad}-`);
          lines.push(
            ...DockerComposeProvisionerDriver.#formatYamlObjectLines(nestedObj, indent + 2),
          );
        }
      } else {
        lines.push(`${pad}- ${DockerComposeProvisionerDriver.#formatYamlScalar(item)}`);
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
