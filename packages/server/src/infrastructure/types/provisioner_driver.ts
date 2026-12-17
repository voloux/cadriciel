import type { CloudMappingProfile } from "./cloud_mapping_profile.js";
import type { RuntimeBindingManifest } from "./runtime_binding_manifest.js";
import type { TopologyManifest } from "./topology_manifest.js";

export interface ProvisionerDriver {
  readonly name: string;
  readonly compile: (
    manifest: TopologyManifest,
    profile: CloudMappingProfile,
  ) => {
    readonly files: Readonly<Record<string, string>>;
    readonly bindingManifest: RuntimeBindingManifest;
  };
}
