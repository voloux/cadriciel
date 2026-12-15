import type { ResolvedVolouxConfig } from "../types/resolved-voloux-config.js";

export const defaultMotionProfiles: Record<
  ResolvedVolouxConfig["motion"]["profile"],
  {
    readonly durationScale: number;
    readonly springs: ResolvedVolouxConfig["motion"]["springs"];
    readonly easing: ResolvedVolouxConfig["motion"]["easing"];
  }
> = {
  snappy: {
    durationScale: 0.85,
    springs: {
      micro: { stiffness: 620, damping: 38, mass: 0.7 },
      standard: { stiffness: 420, damping: 32, mass: 0.9 },
      expressive: { stiffness: 280, damping: 26, mass: 1 },
    },
    easing: { enter: [0.16, 1, 0.3, 1], exit: [0.7, 0, 0.84, 0], standard: [0.2, 0, 0, 1] },
  },
  fluid: {
    durationScale: 1,
    springs: {
      micro: { stiffness: 520, damping: 34, mass: 0.8 },
      standard: { stiffness: 320, damping: 28, mass: 1 },
      expressive: { stiffness: 210, damping: 22, mass: 1.1 },
    },
    easing: { enter: [0.16, 1, 0.3, 1], exit: [0.7, 0, 0.84, 0], standard: [0.22, 1, 0.36, 1] },
  },
  playful: {
    durationScale: 1.1,
    springs: {
      micro: { stiffness: 480, damping: 22, mass: 0.85 },
      standard: { stiffness: 290, damping: 18, mass: 1 },
      expressive: { stiffness: 190, damping: 15, mass: 1.1 },
    },
    easing: {
      enter: [0.34, 1.56, 0.64, 1],
      exit: [0.68, -0.55, 0.27, 1.55],
      standard: [0.25, 1.25, 0.5, 1],
    },
  },
  calm: {
    durationScale: 1.25,
    springs: {
      micro: { stiffness: 340, damping: 36, mass: 1 },
      standard: { stiffness: 220, damping: 30, mass: 1.1 },
      expressive: { stiffness: 150, damping: 26, mass: 1.2 },
    },
    easing: { enter: [0.25, 0.8, 0.25, 1], exit: [0.4, 0, 1, 1], standard: [0.4, 0, 0.2, 1] },
  },
  instant: {
    durationScale: 0,
    springs: {
      micro: { stiffness: 1000, damping: 100, mass: 0.5 },
      standard: { stiffness: 1000, damping: 100, mass: 0.5 },
      expressive: { stiffness: 1000, damping: 100, mass: 0.5 },
    },
    easing: { enter: [0, 0, 1, 1], exit: [0, 0, 1, 1], standard: [0, 0, 1, 1] },
  },
};
