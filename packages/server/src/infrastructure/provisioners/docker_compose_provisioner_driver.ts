import { createHash } from "node:crypto";

import type { CloudMappingProfile } from "../types/cloud_mapping_profile.js";
import type { ProvisionerDriver } from "../types/provisioner_driver.js";
import type { RuntimeBindingManifest } from "../types/runtime_binding_manifest.js";
import type { TopologyManifest } from "../types/topology_manifest.js";

export class DockerComposeProvisionerDriver implements ProvisionerDriver {
  readonly name = "docker-compose";

  compile(
    manifest: TopologyManifest,
    profile: CloudMappingProfile,
  ): {
    readonly files: Readonly<Record<string, string>>;
    readonly bindingManifest: RuntimeBindingManifest;
  } {
    const services: string[] = ["services:"];
    const bindings: Record<
      string,
      { readonly kind: string; readonly resourceId: string; readonly endpoint: string }
    > = {};

    for (const res of manifest.resources) {
      const image = DockerComposeProvisionerDriver.#defaultImage(res.kind);
      services.push(`  ${res.name}:`, `    image: ${image}`);
      bindings[res.name] = {
        kind: res.kind,
        resourceId: `local-${res.name}`,
        endpoint: `localhost:${res.name}`,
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
        "docker-compose.yml": `${services.join("\n")}\n`,
        "bindings.manifest.json": JSON.stringify(bindingManifest, null, 2),
      },
      bindingManifest,
    };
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
        return "minio/minio:latest";
      }
      default: {
        return "alpine:3.21";
      }
    }
  }
}
