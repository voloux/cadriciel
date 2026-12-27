import { useRef, useState } from "react";

import { Box, MediaPrimitive } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { LightboxController } from "../controllers/lightbox_controller.js";

import type { ReactElement } from "react";

import type { LightboxPictureProps } from "../types/lightbox_picture_props.js";

/** A picture in its own size or, where the window has less room, as large as it fits. */
export function LightboxPicture(props: LightboxPictureProps): ReactElement {
  const { alt, animation, roomHeight, src, testId } = props;
  const tokens = useVolouxTokens();
  const boxRef = useRef<unknown>(null);
  const [sizeless, setSizeless] = useState<{ readonly src: string; readonly ratio: number }>();
  // The stage's width as well, for React Native, which needs a number.
  const roomWidth = `calc(84vw - ${String(Math.ceil((tokens.spacing["4"] ?? 16) * 1.68))}px)`;

  return (
    <Box
      ref={boxRef}
      style={{ display: "flex", alignItems: "center", justifyContent: "center", animation }}
    >
      <MediaPrimitive
        alt={alt}
        objectFit="contain"
        onLoad={(naturalSize) => {
          if (LightboxController.isCollapsed(boxRef.current)) {
            const ratio = naturalSize === null ? 1 : naturalSize.width / naturalSize.height;
            setSizeless({ src, ratio });
          }
        }}
        src={src}
        style={{
          width:
            sizeless?.src === src
              ? LightboxController.resolveFilledWidth(roomWidth, roomHeight, sizeless.ratio)
              : undefined,
          maxWidth: `min(100%, ${roomWidth})`,
          maxHeight: roomHeight,
          borderRadius: tokens.radii.md,
        }}
        testId={testId}
      />
    </Box>
  );
}
