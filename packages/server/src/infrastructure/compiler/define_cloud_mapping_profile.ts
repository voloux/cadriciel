import type { CloudMappingProfile } from "../types/cloud_mapping_profile.js";

export function defineCloudMappingProfile(profile: CloudMappingProfile): CloudMappingProfile {
  return Object.freeze(profile);
}
