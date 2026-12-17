import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface AudioPlayerStyles {
  readonly activeWaveColor: string;
  readonly inactiveWaveColor: string;
  readonly playIconColor: string;
  readonly muteIconColor: string;
  readonly containerStyle: PrimitiveStyle;
  readonly topRowStyle: PrimitiveStyle;
  readonly leftGroupStyle: PrimitiveStyle;
  readonly motionWrapStyle: PrimitiveStyle;
  readonly playButtonStyle: PrimitiveStyle;
  readonly playIconWrapStyle: PrimitiveStyle;
  readonly metaColumnStyle: PrimitiveStyle;
  readonly titleStyle: PrimitiveStyle;
  readonly artistStyle: PrimitiveStyle;
  readonly rightGroupStyle: PrimitiveStyle;
  readonly muteButtonStyle: PrimitiveStyle;
  readonly volumeSliderStyle: PrimitiveStyle;
  readonly volumeTrackStyle: PrimitiveStyle;
  readonly volumeFillStyle: PrimitiveStyle;
  readonly volumeThumbStyle: PrimitiveStyle;
  readonly rateButtonStyle: PrimitiveStyle;
  readonly rateBumpStyle: PrimitiveStyle;
  readonly rateTextStyle: PrimitiveStyle;
  readonly waveformRowStyle: PrimitiveStyle;
  readonly measuredWrapStyle: PrimitiveStyle;
  readonly waveformSliderStyle: PrimitiveStyle;
  readonly playheadStyle: PrimitiveStyle;
  readonly hoverPreviewStyle?: PrimitiveStyle | undefined;
  readonly hoverPreviewTextStyle: PrimitiveStyle;
  readonly timeButtonStyle: PrimitiveStyle;
  readonly timeTextStyle: PrimitiveStyle;
}
