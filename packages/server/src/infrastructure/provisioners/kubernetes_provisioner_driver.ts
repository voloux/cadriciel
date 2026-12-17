import { createHash } from "node:crypto";

import type { CloudMappingProfile } from "../types/cloud_mapping_profile.js";
import type { ProvisionerDriver } from "../types/provisioner_driver.js";
import type { RuntimeBindingManifest } from "../types/runtime_binding_manifest.js";
import type { TopologyManifest } from "../types/topology_manifest.js";

export class KubernetesProvisionerDriver implements ProvisionerDriver {
  readonly name = "kubernetes-crossplane";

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

    for (const res of manifest.resources) {
      const resourceId = `${manifest.serviceName}-${res.name}`;
      docs.push(
        [
          "apiVersion: platform.voloux.dev/v1alpha1",
          `kind: ${res.kind.charAt(0).toUpperCase()}${res.kind.slice(1)}Claim`,
          "metadata:",
          `  name: ${resourceId}`,
          `  namespace: ${profile.environment}`,
          "spec:",
          `  region: ${profile.region}`,
          `  configJson: ${JSON.stringify(JSON.stringify(res.config))}`,
        ].join("\n"),
      );
      bindings[res.name] = {
        kind: res.kind,
        resourceId,
        endpoint: `${resourceId}.${profile.environment}.svc.cluster.local`,
        secretPath: `secret://${profile.environment}/${resourceId}`,
      };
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
}
