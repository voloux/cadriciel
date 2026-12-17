import { useEffect, useState } from "react";
import { Appearance } from "react-native";

export function useSystemScheme(): "light" | "dark" {
  const [scheme, setScheme] = useState<"light" | "dark">(() =>
    Appearance.getColorScheme() === "dark" ? "dark" : "light",
  );

  useEffect(() => {
    const subscription = Appearance.addChangeListener((preferences) => {
      setScheme(preferences.colorScheme === "dark" ? "dark" : "light");
    });
    return (): void => {
      subscription.remove();
    };
  }, []);

  return scheme;
}
