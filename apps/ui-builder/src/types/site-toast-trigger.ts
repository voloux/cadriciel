import type { SemanticTone } from "@voloux/ui/tokens";

export type SiteToastTrigger = (title: string, description?: string, tone?: SemanticTone) => void;
