import { composeEventHandlers } from "./compose_event_handlers.js";

/**
 * Merges base library props with consumer/child props so slot composition preserves refs, merges
 * `className` and `style`, and composes event handlers consumer-first with `preventDefault()` abort
 * semantics.
 */
export function mergeProps(
  libraryProps: Readonly<Record<string, unknown>>,
  childProps: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...libraryProps };

  for (const [key, childValue] of Object.entries(childProps)) {
    const libraryValue = merged[key];

    if (key === "ref") {
      if (
        libraryValue !== undefined &&
        libraryValue !== null &&
        childValue !== undefined &&
        childValue !== null
      ) {
        merged[key] = (node: unknown): (() => void) | undefined => {
          const cleanups: Array<() => void> = [];
          for (const candidate of [libraryValue, childValue]) {
            if (typeof candidate === "function") {
              const res: unknown = Reflect.apply(candidate, undefined, [node]);
              if (typeof res === "function") {
                cleanups.push(() => {
                  Reflect.apply(res, undefined, []);
                });
              }
            } else if (typeof candidate === "object" && "current" in candidate) {
              Reflect.set(candidate, "current", node);
            }
          }
          if (cleanups.length === 0) {
            return undefined;
          }
          return (): void => {
            for (const cleanup of cleanups) {
              cleanup();
            }
          };
        };
      } else if (childValue !== undefined) {
        merged[key] = childValue;
      }
      continue;
    }

    if (key === "className") {
      const parts = [libraryValue, childValue].filter(
        (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
      );
      merged[key] = parts.length > 0 ? parts.join(" ") : undefined;
      continue;
    }

    if (key === "style") {
      if (
        typeof libraryValue === "object" &&
        libraryValue !== null &&
        !Array.isArray(libraryValue) &&
        typeof childValue === "object" &&
        childValue !== null &&
        !Array.isArray(childValue)
      ) {
        merged[key] = { ...libraryValue, ...childValue };
      } else if (childValue !== undefined) {
        merged[key] = childValue;
      }
      continue;
    }

    if (
      /^on[A-Z]/u.test(key) &&
      typeof libraryValue === "function" &&
      typeof childValue === "function"
    ) {
      merged[key] = composeEventHandlers(
        (event: unknown): void => {
          Reflect.apply(childValue, undefined, [event]);
        },
        (event: unknown): void => {
          Reflect.apply(libraryValue, undefined, [event]);
        },
      );
      continue;
    }

    if (childValue !== undefined) {
      merged[key] = childValue;
    }
  }

  return merged;
}
