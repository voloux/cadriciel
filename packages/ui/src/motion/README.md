# `@voloux/ui` Motion Subsystem

Provides damped spring physics solvers, motion profile timing, haptics, tactile audio, `MotionView`, and thirteen motion hooks across Web, Native, and Electron. Entrypoint: `@voloux/ui/motion`.

## Usage

```ts
import {
  AudioContextController,
  HapticsController,
  MotionConfigContext,
  MotionTimingController,
} from "@voloux/ui/motion";
```

## Exports and Scope

| Item                     | Role                                         |
| ------------------------ | -------------------------------------------- |
| `AudioContextController` | Controller                                   |
| `HapticsController`      | Controller                                   |
| `MotionConfigContext`    | React context                                |
| `MotionTimingController` | Controller                                   |
| `MotionView`             | View                                         |
| `MotionViewController`   | Controller                                   |
| `MotionViewModel`        | Model                                        |
| `SpringPhysicsModel`     | Model                                        |
| `SpringSolverController` | Controller                                   |
| `TactileAudioController` | Controller                                   |
| `useAnimatedNumber`      | React hook                                   |
| `useAnimationPaused`     | React hook                                   |
| `useCollapsible`         | React hook                                   |
| `useDragSpring`          | React hook                                   |
| `useHaptics`             | React hook                                   |
| `useMotionTransition`    | React hook                                   |
| `usePresence`            | React hook                                   |
| `usePressMotion`         | React hook                                   |
| `useReducedMotion`       | React hook                                   |
| `useSlidingIndicator`    | React hook                                   |
| Additional exports       | 3 additional symbols in the subsystem barrel |

_Source: `packages/ui/src/motion/index.web.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `MotionViewModel`, `SpringPhysicsModel`, behavior in `AudioContextController`, `HapticsController`, `MotionTimingController`, `MotionViewController`, `SpringSolverController`, `TactileAudioController`, and output serialization in `MotionView` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
