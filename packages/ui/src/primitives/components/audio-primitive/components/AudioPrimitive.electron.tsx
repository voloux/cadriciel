import { AudioPrimitive as WebAudioPrimitive } from "./AudioPrimitive.web.js";

import type { ReactElement } from "react";

import type { AudioPrimitiveProps } from "../types/audio_primitive_props.js";

export function AudioPrimitive(props: AudioPrimitiveProps): ReactElement {
  return <WebAudioPrimitive {...props} />;
}
