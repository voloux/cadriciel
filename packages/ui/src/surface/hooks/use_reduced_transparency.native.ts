import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export function useReducedTransparency(): boolean {
  const [reduced, setReduced] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    const queryFn = AccessibilityInfo.isReduceTransparencyEnabled;

    async function loadInitial(): Promise<void> {
      if (typeof queryFn !== "function") {
        return;
      }
      try {
        const enabled = await queryFn();
        if (mounted) {
          setReduced(enabled);
        }
      } catch {
        // Ignore platform unavailability
      }
    }

    void loadInitial();

    const subscription = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      (enabled) => {
        if (mounted) {
          setReduced(enabled);
        }
      },
    );
    return (): void => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
