import { useEffect, useState } from "react";
import { Appearance } from "react-native";

function normalizeScheme(value: "light" | "dark" | null | undefined): "light" | "dark" {
  return value === "dark" ? "dark" : "light";
}

export function useSystemScheme(): "light" | "dark" {
  const [scheme, setScheme] = useState<"light" | "dark">(() =>
    normalizeScheme(Appearance.getColorScheme()),
  );

  useEffect(() => {
    const subscription = Appearance.addChangeListener((preferences) => {
      setScheme(normalizeScheme(preferences.colorScheme));
    });
    return () => {
      subscription.remove();
    };
  }, []);

  return scheme;
}
