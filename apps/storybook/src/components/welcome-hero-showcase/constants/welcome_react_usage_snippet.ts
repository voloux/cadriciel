export const welcomeReactUsageSnippet = `import { Button, Card, Heading, Stack, VolouxProvider } from "@voloux/ui";
import config from "./voloux.config.json";

export function App() {
  return (
    <VolouxProvider config={config}>
      <Card header={<Heading level={3}>Workspace Ready</Heading>}>
        <Stack direction="horizontal" gap="3">
          <Button emphasis="solid">Deploy Theme</Button>
          <Button emphasis="soft">Audit Contrast</Button>
        </Stack>
      </Card>
    </VolouxProvider>
  );
}`;
