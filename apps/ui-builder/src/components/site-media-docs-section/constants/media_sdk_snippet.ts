export const mediaSdkSnippet = `import { VolouxProvider, Button, Card } from "@voloux/ui";
import config from "./voloux.config.json";

export function NorthstarApp() {
  return (
    <VolouxProvider config={config}>
      <Card header="Live Design System">
        <Button>Deploy Tokens</Button>
      </Card>
    </VolouxProvider>
  );
}`;
