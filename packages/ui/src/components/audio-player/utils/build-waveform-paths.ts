interface WaveformPath {
  readonly d: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly strokeLinecap: "round";
  readonly animation?: string | undefined;
  readonly transition?: string | undefined;
  readonly transformOrigin?: string | undefined;
}

export function buildWaveformPaths(options: {
  readonly bars: readonly number[];
  readonly width: number;
  readonly height: number;
  readonly progressRatio: number;
  readonly activeColor: string;
  readonly inactiveColor: string;
  readonly playing?: boolean | undefined;
  readonly reducedMotion?: boolean | undefined;
  /** Lay bars out from the right edge so progress fills from inline-start in RTL. */
  readonly mirrored?: boolean | undefined;
}): readonly WaveformPath[] {
  const {
    bars,
    width,
    height,
    progressRatio,
    activeColor,
    inactiveColor,
    playing = false,
    reducedMotion = false,
    mirrored = false,
  } = options;
  if (bars.length === 0) {
    return [];
  }

  const slotWidth = width / bars.length;
  const strokeWidth = Math.max(2, Math.min(4, Math.floor(slotWidth * 0.55)));
  const midY = height / 2;
  const maxHalfHeight = Math.max(4, (height - 4) / 2);
  const clampedRatio = Math.min(1, Math.max(0, progressRatio));

  const paths: WaveformPath[] = [];
  for (let i = 0; i < bars.length; i += 1) {
    const raw = bars[i] ?? 0.2;
    const normalized = Math.min(1, Math.max(0.12, Number.isFinite(raw) ? raw : 0.2));
    const halfBar = Math.max(2, normalized * maxHalfHeight);
    const slotCenter = i * slotWidth + slotWidth / 2;
    const x = Math.round((mirrored ? width - slotCenter : slotCenter) * 100) / 100;
    const y1 = Math.round((midY - halfBar) * 100) / 100;
    const y2 = Math.round((midY + halfBar) * 100) / 100;
    const barProgress = (i + 0.5) / bars.length;
    const isActive = barProgress <= clampedRatio;
    const stroke = isActive ? activeColor : inactiveColor;
    const nearPlayhead = Math.abs(barProgress - clampedRatio) <= 0.16;
    const pulseDuration = 540 + (i % 4) * 140;
    const pulseDelay = (i % 5) * 60;
    let animation: string | undefined;
    if (playing && !reducedMotion) {
      if (nearPlayhead) {
        animation = `vx-bump ${String(pulseDuration)}ms var(--vx-motion-ease-standard) ${String(pulseDelay)}ms infinite`;
      } else if (isActive) {
        animation = `vx-pulse ${String(pulseDuration + 240)}ms var(--vx-motion-ease-standard) ${String(pulseDelay)}ms infinite`;
      }
    }
    paths.push({
      d: `M ${String(x)} ${String(y1)} L ${String(x)} ${String(y2)}`,
      stroke,
      strokeWidth,
      strokeLinecap: "round",
      transformOrigin: "center",
      transition: reducedMotion
        ? undefined
        : "stroke var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      animation,
    });
  }

  return paths;
}
