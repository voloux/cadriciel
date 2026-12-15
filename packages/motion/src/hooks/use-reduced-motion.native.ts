import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    async function loadPreference(): Promise<void> {
      try {
        const enabled = await AccessibilityInfo.isReduceMotionEnabled();
        if (mounted) {
          setReducedMotion(enabled);
        }
      } catch {
        // Ignore unavailable native accessibility queries
      }
    }

    void loadPreference();

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      if (mounted) {
        setReducedMotion(enabled);
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reducedMotion;
}
