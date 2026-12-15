import { Platform } from "react-native";

export function isApplePlatform(): boolean {
  return Platform.OS === "ios" || Platform.OS === "macos";
}
