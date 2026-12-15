declare module "expo-haptics" {
  export function selectionAsync(): Promise<void>;
  export function impactAsync(style?: "light" | "medium" | "heavy"): Promise<void>;
  export function notificationAsync(type?: "success" | "warning" | "error"): Promise<void>;
}
