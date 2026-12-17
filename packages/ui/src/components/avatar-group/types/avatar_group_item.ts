import type { AvatarPresence } from "../../avatar/index.js";

export interface AvatarGroupItem {
  readonly id: string;
  readonly name: string;
  readonly src?: string | undefined;
  readonly presence?: AvatarPresence | undefined;
  readonly roleLabel?: string | undefined;
}
