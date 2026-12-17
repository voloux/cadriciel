import { I18nManager } from "react-native";

export function useResolvedDirection(configDirection: "ltr" | "rtl" | "auto"): "ltr" | "rtl" {
  if (configDirection === "ltr" || configDirection === "rtl") {
    return configDirection;
  }
  return I18nManager.isRTL ? "rtl" : "ltr";
}
