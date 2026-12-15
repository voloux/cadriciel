export function resolveModalMaxWidth(size: "sm" | "md" | "lg" | "xl" | "full"): number | string {
  switch (size) {
    case "sm": {
      return 400;
    }
    case "md": {
      return 540;
    }
    case "lg": {
      return 720;
    }
    case "xl": {
      return 960;
    }
    case "full": {
      return "calc(100vw - 32px)";
    }
  }
}
