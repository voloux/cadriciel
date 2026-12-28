import { useMemo, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import {
  Badge,
  bootstrapIconNames,
  Button,
  Icon,
  SearchInput,
  Stack,
  Surface,
  Text,
  VolouxProvider,
} from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

import type { BootstrapIconName } from "@voloux/ui";

const iconSizes = ["xs", "sm", "md", "lg", "xl"] as const;
const iconTones = ["neutral", "accent", "success", "warning", "danger", "info"] as const;
const rotations = [0, 90, 180, 270] as const;
const flips = ["horizontal", "vertical", "both"] as const;

const sizeShowcaseItems: ReadonlyArray<{
  readonly label: string;
  readonly pixels: string;
  readonly size: "xs" | "sm" | "md" | "lg" | "xl" | number;
}> = [
  { label: "xs", pixels: "12px", size: "xs" },
  { label: "sm", pixels: "14px", size: "sm" },
  { label: "md", pixels: "16px", size: "md" },
  { label: "lg", pixels: "20px", size: "lg" },
  { label: "xl", pixels: "24px", size: "xl" },
  { label: "32", pixels: "32px", size: 32 },
  { label: "48", pixels: "48px", size: 48 },
];

type CatalogCategory =
  | "All"
  | "Filled"
  | "Arrows"
  | "Media"
  | "Files"
  | "UI"
  | "Commerce"
  | "Devices"
  | "Social";

const CATALOG_CATEGORIES: readonly CatalogCategory[] = [
  "All",
  "Filled",
  "Arrows",
  "Media",
  "Files",
  "UI",
  "Commerce",
  "Devices",
  "Social",
];

const CATEGORY_PATTERNS: Readonly<Record<Exclude<CatalogCategory, "All">, RegExp>> = {
  Filled: /-fill$/,
  Arrows:
    /^(arrow|arrows|chevron|caret|box-arrow|skip-|fast-forward|rewind|chevron-|sign-turn|shuffle|repeat)/,
  Media:
    /^(play|pause|stop|record|volume|mic|music|film|camera|image|images|video|cast|broadcast|headphones|speaker|vinyl|collection-play|disc)/,
  Files:
    /^(file|files|folder|archive|clipboard|journal|book|bookmark|card-text|newspaper|receipt|paperclip|save|download|upload|cloud)/,
  UI: /^(check|x-|plus|dash|search|sliders|gear|bell|eye|lock|unlock|shield|filter|funnel|grid|list|layout|menu|three-dots|info|exclamation|question|trash|pencil|copy|link|star|heart|flag|pin|tag)/,
  Commerce:
    /^(bag|basket|cart|cash|coin|credit-card|currency|gift|percent|piggy-bank|receipt|shop|tag|tags|ticket|upc|wallet|bank|box-seam|truck)/,
  Devices:
    /^(phone|laptop|display|pc|tablet|watch|tv|cpu|gpu|memory|hdd|ssd|nvme|keyboard|mouse|printer|router|usb|bluetooth|wifi|battery|plug|motherboard|headset)/,
  Social:
    /^(github|git|google|apple|microsoft|twitter|meta|facebook|instagram|linkedin|youtube|discord|slack|reddit|twitch|tiktok|whatsapp|telegram|signal|mastodon|bluesky|threads|dribbble|behance|medium|spotify|stripe|paypal|vimeo|pinterest|snapchat|skype|stack-overflow|yelp)/,
};

const PAGE_SIZE = 120;

function matchesCategory(name: BootstrapIconName, category: CatalogCategory): boolean {
  if (category === "All") {
    return true;
  }
  return CATEGORY_PATTERNS[category].test(name);
}

function BootstrapIconCatalogDemo(): ReactElement {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CatalogCategory>("All");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [copiedName, setCopiedName] = useState<BootstrapIconName | null>(null);

  const totalCount = bootstrapIconNames.length;
  const formattedTotal = totalCount.toLocaleString("en-US");

  const filteredNames = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return bootstrapIconNames.filter((name) => {
      if (!matchesCategory(name, category)) {
        return false;
      }
      if (normalizedQuery.length === 0) {
        return true;
      }
      return name.includes(normalizedQuery);
    });
  }, [query, category]);

  const visibleNames = useMemo(
    () => filteredNames.slice(0, visibleLimit),
    [filteredNames, visibleLimit],
  );

  const remainingCount = filteredNames.length - visibleNames.length;

  const handleCopy = async (name: BootstrapIconName): Promise<void> => {
    const snippet = `<Icon name="${name}" />`;
    setCopiedName(name);
    try {
      await globalThis.navigator.clipboard.writeText(snippet);
    } catch {
      // Ignore clipboard permission errors in headless/sandboxed environments.
    }
  };

  const countSummary =
    filteredNames.length === totalCount
      ? `Showing ${visibleNames.length.toLocaleString("en-US")} of ${formattedTotal} Bootstrap Icons`
      : `Showing ${visibleNames.length.toLocaleString("en-US")} of ${filteredNames.length.toLocaleString("en-US")} matching (${formattedTotal} total Bootstrap Icons)`;

  return (
    <Stack gap="4">
      <Surface padding="4" tier="raised">
        <Stack gap="3">
          <Stack align="center" direction="horizontal" justify="between" wrap>
            <Stack gap="1">
              <Text size="md" weight="semibold">
                Bootstrap Icons Catalog
              </Text>
              <Text muted size="sm">
                {countSummary}
              </Text>
            </Stack>
            {copiedName !== null ? (
              <Badge emphasis="soft" tone="success">
                Copied {`<Icon name="${copiedName}" />`}
              </Badge>
            ) : (
              <Text muted size="xs">
                Click any icon to copy JSX snippet
              </Text>
            )}
          </Stack>

          <SearchInput
            ariaLabel="Search Bootstrap Icons"
            onChange={(nextValue) => {
              setQuery(nextValue);
              setVisibleLimit(PAGE_SIZE);
            }}
            placeholder={`Search ${formattedTotal} Bootstrap Icons...`}
            value={query}
          />

          <Stack direction="horizontal" gap="2" wrap>
            {CATALOG_CATEGORIES.map((pill) => (
              <Button
                emphasis={category === pill ? "solid" : "soft"}
                key={pill}
                onPress={() => {
                  setCategory(pill);
                  setVisibleLimit(PAGE_SIZE);
                }}
                size="sm"
                tone={category === pill ? "brand" : "neutral"}
              >
                {pill}
              </Button>
            ))}
          </Stack>
        </Stack>
      </Surface>

      {visibleNames.length === 0 ? (
        <Surface padding="5" tier="raised">
          <Stack align="center" gap="3">
            <Icon name="search" size="xl" tone="neutral" />
            <Text muted size="sm">
              No Bootstrap Icons matched &ldquo;{query}&rdquo; in {category}.
            </Text>
            <Button
              emphasis="soft"
              onPress={() => {
                setQuery("");
                setCategory("All");
                setVisibleLimit(PAGE_SIZE);
              }}
              size="sm"
            >
              Reset filters
            </Button>
          </Stack>
        </Surface>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(136px, 1fr))",
            gap: 10,
          }}
        >
          {visibleNames.map((name) => {
            const isCopied = copiedName === name;
            return (
              <button
                aria-label={`Copy ${name} icon`}
                data-vx-focus-ring="outside"
                key={name}
                onClick={() => {
                  void handleCopy(name);
                }}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "14px 10px",
                  borderRadius: "var(--vx-radius-md, 10px)",
                  border: isCopied
                    ? "1px solid var(--vx-success-9, #16a34a)"
                    : "1px solid var(--vx-border-subtle, rgba(128, 128, 128, 0.25))",
                  background: "var(--vx-surface-raised, transparent)",
                  color: "inherit",
                  cursor: "pointer",
                  textAlign: "center",
                  minHeight: 92,
                }}
                type="button"
              >
                <Icon name={name} size="xl" tone={isCopied ? "success" : "neutral"} />
                <Text size="xs" style={{ wordBreak: "break-word", lineHeight: 1.25 }}>
                  {isCopied ? "Copied!" : name}
                </Text>
              </button>
            );
          })}
        </div>
      )}

      {remainingCount > 0 ? (
        <Stack align="center" direction="horizontal" gap="3" justify="center" wrap>
          <Button
            emphasis="outline"
            onPress={() => {
              setVisibleLimit((current) => current + PAGE_SIZE);
            }}
            size="sm"
          >
            Load more ({Math.min(PAGE_SIZE, remainingCount)} of{" "}
            {remainingCount.toLocaleString("en-US")} remaining)
          </Button>
          <Button
            emphasis="ghost"
            onPress={() => {
              setVisibleLimit(filteredNames.length);
            }}
            size="sm"
          >
            Show all {filteredNames.length.toLocaleString("en-US")}
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
}

const meta = {
  title: "Components/Media/Icon",
  component: Icon,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "First-class cross-platform Bootstrap Icons component bundling all 2,078 official glyphs with semantic tone resolution, tokenized size presets, rotation, flip, spin, RTL mirroring, and accessible labeling.",
      },
    },
  },
  argTypes: {
    name: {
      control: "text",
      description: "Official Bootstrap Icon name (all 2,078 glyphs supported).",
      table: { category: "Content" },
    },
    size: {
      control: "select",
      options: iconSizes,
      description:
        "Named size that follows the text size of the theme (at 16px text: xs 12px, sm 14px, md 16px, lg 20px, xl 24px), or exact pixels.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: iconTones,
      description: "Semantic color ramp applied to the icon fill.",
      table: { category: "Appearance" },
    },
    rotate: {
      control: "select",
      options: rotations,
      description: "Clockwise rotation angle in degrees.",
      table: { category: "Transform" },
    },
    flip: {
      control: "select",
      options: [undefined, ...flips],
      description: "Mirrors the icon horizontally, vertically, or along both axes.",
      table: { category: "Transform" },
    },
    mirrorInRtl: {
      control: "boolean",
      description:
        "Automatically flips directional icons horizontally when layout direction is RTL.",
      table: { category: "Transform" },
    },
    spin: {
      control: "boolean",
      description: "Applies continuous rotation animation unless reduced motion is active.",
      table: { category: "Motion" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label; when omitted, the icon is marked decorative (aria-hidden).",
      table: { category: "Accessibility" },
    },
    color: {
      control: "color",
      description: "Explicit CSS color override taking precedence over tone.",
      table: { category: "Appearance" },
    },
    style: { table: { disable: true } },
    testId: { table: { disable: true } },
  },
  args: {
    name: "rocket-takeoff",
    size: "xl",
    tone: "accent",
    rotate: 0,
    flip: undefined,
    mirrorInRtl: false,
    spin: false,
    ariaLabel: undefined,
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector(
      '[data-vx-icon="rocket-takeoff"][data-vx-icon-set="bootstrap"]',
    );
    await expect(svg).not.toBeNull();
  },
};

export const SizesAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="semibold">
          Size Scale
        </Text>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(108px, 1fr))",
            gap: 12,
          }}
        >
          {sizeShowcaseItems.map((item) => (
            <Surface key={item.label} padding="3" tier="raised">
              <Stack align="center" gap="2">
                <div
                  style={{
                    minHeight: 52,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="rocket-takeoff" size={item.size} tone="accent" />
                </div>
                <Text size="xs" weight="medium">
                  {item.label} ({item.pixels})
                </Text>
              </Stack>
            </Surface>
          ))}
        </div>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="semibold">
          Semantic Tones
        </Text>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
            gap: 12,
          }}
        >
          {iconTones.map((tone) => (
            <Surface key={tone} padding="3" tier="raised">
              <Stack align="center" gap="2">
                <Icon name="shield-check" size={28} tone={tone} />
                <Text size="xs" weight="medium">
                  {tone}
                </Text>
              </Stack>
            </Surface>
          ))}
        </div>
      </Stack>
    </Stack>
  ),
};

export const TransformsAndRtl: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="semibold">
          Rotation
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          {rotations.map((deg) => (
            <Surface key={deg} padding="3" tier="raised">
              <Stack align="center" gap="2" style={{ minWidth: 84 }}>
                <Icon name="arrow-right" rotate={deg} size="xl" tone="accent" />
                <Text size="xs" weight="medium">
                  {deg}deg
                </Text>
              </Stack>
            </Surface>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="semibold">
          Flip &amp; Spin
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          {flips.map((flipMode) => (
            <Surface key={flipMode} padding="3" tier="raised">
              <Stack align="center" gap="2" style={{ minWidth: 96 }}>
                <Icon flip={flipMode} name="rocket-takeoff" size="xl" tone="info" />
                <Text size="xs" weight="medium">
                  flip=&quot;{flipMode}&quot;
                </Text>
              </Stack>
            </Surface>
          ))}
          <Surface padding="3" tier="raised">
            <Stack align="center" gap="2" style={{ minWidth: 96 }}>
              <Icon name="arrow-repeat" size="xl" spin tone="success" />
              <Text size="xs" weight="medium">
                spin
              </Text>
            </Stack>
          </Surface>
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="semibold">
          RTL Mirroring
        </Text>
        <Stack direction="horizontal" gap="3" wrap>
          <VolouxProvider config={{ layout: { direction: "ltr" } }}>
            <Surface padding="3" tier="raised">
              <Stack align="center" gap="2" style={{ minWidth: 140 }}>
                <Icon mirrorInRtl name="arrow-right" size="xl" tone="accent" />
                <Text size="xs" weight="medium">
                  LTR (mirrorInRtl)
                </Text>
              </Stack>
            </Surface>
          </VolouxProvider>
          <VolouxProvider config={{ layout: { direction: "rtl" } }}>
            <Surface padding="3" tier="raised">
              <Stack align="center" gap="2" style={{ minWidth: 140 }}>
                <Icon mirrorInRtl name="arrow-right" size="xl" tone="accent" />
                <Text size="xs" weight="medium">
                  RTL (mirrorInRtl)
                </Text>
              </Stack>
            </Surface>
          </VolouxProvider>
        </Stack>
      </Stack>
    </Stack>
  ),
};

export const BootstrapIconCatalog: Story = {
  parameters: { volouxFullWidth: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/Showing \d+ of 2,078 Bootstrap Icons/)).toBeInTheDocument();

    const searchInput = canvas.getByLabelText("Search Bootstrap Icons");
    await userEvent.type(searchInput, "rocket");

    await expect(canvas.getByText("rocket-takeoff")).toBeInTheDocument();
  },
  render: () => <BootstrapIconCatalogDemo />,
};
