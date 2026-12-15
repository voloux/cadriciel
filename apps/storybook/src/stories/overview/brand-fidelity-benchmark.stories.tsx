import { useState } from "react";
import { expect } from "storybook/test";

import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  CodeBlock,
  Divider,
  Grid,
  Heading,
  Icon,
  ProgressBar,
  Stack,
  StatCard,
  Surface,
  Switch,
  Tabs,
  Text,
  TextField,
  VolouxProvider,
} from "@voloux/ui";
import { validateConfig } from "@voloux/ui/config";

import { ambientMeshBackground } from "../../constants/ambient-mesh-background.js";
import { cycleThreeBrandProfiles } from "../../constants/cycle-three-brand-profiles.js";
import { cycleTwoBrandProfiles } from "../../constants/cycle-two-brand-profiles.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

import type { BrandProfile } from "../../types/brand-profile.js";

const BRAND_PROFILES: readonly BrandProfile[] = [
  {
    id: "apple-macos-tahoe",
    name: "Apple (macOS Tahoe)",
    subtitle: "Liquid Glass · Specular Optics · Pill Controls",
    icon: "apple",
    avatarName: "Craig Federighi",
    badgeLabel: "macOS 26",
    primaryAction: "Continue",
    secondaryAction: "Customize",
    inputPlaceholder: "Search Spotlight...",
    toggleLabel: "Adaptive Liquid Glass refraction",
    progressValue: 78,
    alertTitle: "Continuity Sync Ready",
    alertDescription: "Handoff and Universal Clipboard are active across nearby Apple devices.",
    tabs: [
      {
        value: "general",
        label: "General",
        summary: "Translucent surfaces refract live wallpaper luminance with high-saturation blur.",
      },
      {
        value: "optics",
        label: "Optics",
        summary: "Opacity 0.52, blur 28px, saturation 1.85, pill controls, and segmented tabs.",
      },
    ],
    metrics: [
      { label: "Frame Pacing", value: "120 Hz", delta: "ProMotion" },
      { label: "Backdrop Blur", value: "28 px", delta: "1.85x sat" },
      { label: "Battery Health", value: "98%", delta: "Optimal" },
    ],
    usesAmbientBackdrop: true,
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "liquid-glass",
      palette: { brand: "#007AFF", neutral: "#8E8E93" },
      typography: {
        fontFamily: { sans: ["-apple-system", "SF Pro Text", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 14 },
      color: { scheme: "light", preserveBrandSeed: true, canvas: { light: "#F5F5F7" } },
      surface: { translucency: { opacity: 0.52, blur: 28, saturation: 1.85 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill" },
        card: { emphasis: "glass" },
        tabs: { variant: "segmented" },
        badge: { emphasis: "soft", shape: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "linear",
    name: "Linear",
    subtitle: "Bento Dark · Tight Tracking · Crisp Hairlines",
    icon: "sliders",
    avatarName: "Karri Saarinen",
    badgeLabel: "Cycle 42",
    primaryAction: "Create Issue",
    secondaryAction: "Filter",
    inputPlaceholder: "LIN-482: Refine sync engine...",
    toggleLabel: "Auto-assign to active cycle",
    progressValue: 72,
    alertTitle: "Cycle Velocity On Track",
    alertDescription: "29 of 40 scoped issues merged ahead of Friday freeze.",
    tabs: [
      {
        value: "active",
        label: "Active",
        summary: "Precision dark surfaces layered over #08090A with subtle #22242A borders.",
      },
      {
        value: "backlog",
        label: "Backlog",
        summary: "Compact 5px corners, -0.025em heading tracking, and medium button weight.",
      },
    ],
    metrics: [
      { label: "Cycle Progress", value: "72%", delta: "+9% wk" },
      { label: "Median Triage", value: "14m", delta: "-4m" },
      { label: "Open Bugs", value: "6", delta: "P2 max" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "bento",
      palette: { brand: "#5E6AD2", neutral: "#8A8F98" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 5 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#08090A" },
        surface: { dark: "#111214" },
        surfaceRecessed: { dark: "#0E0F12" },
        border: { dark: "#22242A" },
      },
      typographyScale: { headingLetterSpacing: -0.025 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "stripe",
    name: "Stripe",
    subtitle: "Elevated Light · Brand-Tinted Shadows · Tabular Figures",
    icon: "stripe",
    avatarName: "Patrick Collison",
    badgeLabel: "Live Mode",
    primaryAction: "Create Payment",
    secondaryAction: "Export CSV",
    inputPlaceholder: "pi_3Qx8L2Voloux94a...",
    toggleLabel: "Automatic Radar fraud checks",
    progressValue: 94,
    alertTitle: "Payout Scheduled",
    alertDescription: "$148,920.00 USD settles to Silicon Valley Checking tomorrow at 09:00 UTC.",
    tabs: [
      {
        value: "volume",
        label: "Gross Volume",
        summary: "Brand-tinted layered shadows float crisp white cards above #F6F9FC canvas.",
      },
      {
        value: "webhooks",
        label: "Webhooks",
        summary: "Deep #0A2540 ink paired with #635BFF pill actions and tabular numerals.",
      },
    ],
    metrics: [
      { label: "Gross Volume", value: "$412.8k", delta: "+18.4%" },
      { label: "Auth Rate", value: "99.42%", delta: "+0.18%" },
      { label: "Dispute Rate", value: "0.04%", delta: "Healthy" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#635BFF", neutral: "#425466" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F6F9FC" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#0A2540" },
        border: { light: "#E3E8EE" },
      },
      surface: { elevation: { model: "layered-shadow", intensity: 0.9, shadowTint: "brand" } },
      typographyScale: { headingLetterSpacing: -0.025, tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
      },
    },
  },
  {
    id: "vercel-geist",
    name: "Vercel (Geist)",
    subtitle: "Outlined Monochrome · Pure Black Canvas · High-Precision Contrast",
    icon: "lightning-charge",
    avatarName: "Guillermo Rauch",
    badgeLabel: "Production",
    primaryAction: "Deploy",
    secondaryAction: "View Logs",
    inputPlaceholder: "voloux-web.vercel.app",
    toggleLabel: "Skew Protection enabled",
    progressValue: 100,
    alertTitle: "Deployment Ready",
    alertDescription: "Edge build propagated to 38 regions in 19.4 seconds.",
    tabs: [
      {
        value: "deployments",
        label: "Deployments",
        summary:
          "Inverted monochrome brand (#FFFFFF on #000000) with razor-clean #2E2E2E outlines.",
      },
      {
        value: "domains",
        label: "Domains",
        summary: "Tight -0.03em heading tracking, 6px effective radius, and underline navigation.",
      },
    ],
    metrics: [
      { label: "Build Time", value: "19.4s", delta: "-3.1s" },
      { label: "Edge Cache", value: "98.9%", delta: "HIT" },
      { label: "P99 TTFB", value: "42ms", delta: "Global" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#171717", neutral: "#737373" },
      typography: {
        fontFamily: { sans: ["Geist", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        brand: { light: "#171717", dark: "#FFFFFF" },
        canvas: { light: "#FFFFFF", dark: "#000000" },
        surface: { light: "#FFFFFF", dark: "#0A0A0A" },
        surfaceRecessed: { light: "#FAFAFA", dark: "#111111" },
        border: { light: "#EAEAEA", dark: "#2E2E2E" },
        preserveBrandSeed: true,
      },
      typographyScale: { headingLetterSpacing: -0.03 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
      },
    },
  },
  {
    id: "notion",
    name: "Notion",
    subtitle: "Flat Document Canvas · Warm Off-White Recessed · Calm Utility",
    icon: "file-text",
    avatarName: "Ivan Zhao",
    badgeLabel: "Wiki",
    primaryAction: "Publish Page",
    secondaryAction: "Share",
    inputPlaceholder: "Type '/' for commands...",
    toggleLabel: "Allow public page comments",
    progressValue: 64,
    alertTitle: "Synced Block Updated",
    alertDescription: "Changes to Q4 Roadmap are live across 4 linked teamspaces.",
    tabs: [
      {
        value: "doc",
        label: "Document",
        summary: "Clean white document surface paired with warm #F7F6F3 recessed side panels.",
      },
      {
        value: "history",
        label: "History",
        summary: "Restrained 6px radius, #E9E9E7 hairlines, and calm #2383E2 interactive blue.",
      },
    ],
    metrics: [
      { label: "Team Docs", value: "1,284", delta: "+38 wk" },
      { label: "Editors", value: "24", delta: "Online" },
      { label: "Verified", value: "91%", delta: "Wiki" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2383E2", neutral: "#787774" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "light",
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF", dark: "#202020" },
        surfaceRecessed: { light: "#F7F6F3", dark: "#252525" },
        border: { light: "#E9E9E7" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "spotify",
    name: "Spotify",
    subtitle: "Borderless Dark · Tonal Layering · Bold Green Pill Actions",
    icon: "spotify",
    avatarName: "Daniel Ek",
    badgeLabel: "Lossless",
    primaryAction: "Play Mix",
    secondaryAction: "Follow",
    inputPlaceholder: "Search artists, albums, or tracks...",
    toggleLabel: "Crossfade tracks seamlessly",
    progressValue: 56,
    alertTitle: "Now Playing on Studio Monitors",
    alertDescription: "Midnight Synthwave Radio · 48 tracks queued in high fidelity.",
    tabs: [
      {
        value: "queue",
        label: "Up Next",
        summary:
          "Zero borders and zero shadows: depth comes purely from #121212 -> #181818 -> #242424.",
      },
      {
        value: "lyrics",
        label: "Lyrics",
        summary: "Signature #1DB954 bold pill actions, pill inputs, and soft surface cards.",
      },
    ],
    metrics: [
      { label: "Monthly Listeners", value: "4.2M", delta: "+11%" },
      { label: "Bitrate", value: "320k", delta: "Very High" },
      { label: "Saved Tracks", value: "842", delta: "Synced" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#1DB954", neutral: "#B3B3B3" },
      typography: {
        fontFamily: { sans: ["Circular Std", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#121212" },
        surface: { dark: "#181818" },
        surfaceRecessed: { dark: "#242424" },
      },
      surface: { border: { width: 0, style: "none" }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "soft" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "discord",
    name: "Discord",
    subtitle: "Charcoal Slate · Blurple Brand · Soft Borderless Channels",
    icon: "discord",
    avatarName: "Jason Citron",
    badgeLabel: "Voice Active",
    primaryAction: "Join Stage",
    secondaryAction: "Invite",
    inputPlaceholder: "Message #design-systems",
    toggleLabel: "Krisp noise suppression",
    progressValue: 82,
    alertTitle: "Connected to US-West Voice",
    alertDescription: "18ms latency · 12 members listening in Design Critique.",
    tabs: [
      {
        value: "channels",
        label: "Channels",
        summary: "Signature #313338 canvas, #383A40 surface, and #2B2D31 recessed sidebar layers.",
      },
      {
        value: "members",
        label: "Members",
        summary: "Exact #5865F2 blurple accents, rounded soft inputs, and pill channel tabs.",
      },
    ],
    metrics: [
      { label: "Online Now", value: "1,428", delta: "+96" },
      { label: "Voice Ping", value: "18ms", delta: "RTC OK" },
      { label: "Server Boost", value: "Lvl 3", delta: "18 boosts" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#5865F2", neutral: "#949BA4" },
      typography: {
        fontFamily: { sans: ["gg sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#313338" },
        surface: { dark: "#383A40" },
        surfaceRecessed: { dark: "#2B2D31" },
        foreground: { dark: "#F2F3F5" },
      },
      surface: { border: { width: 0, style: "none" }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "soft" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "duolingo",
    name: "Duolingo",
    subtitle: "3D Bottom-Lip Elevation · Playful Motion · Bold Uppercase CTA",
    icon: "award",
    avatarName: "Duo Owl",
    badgeLabel: "365 Day Streak",
    primaryAction: "Start Lesson",
    secondaryAction: "Practice",
    inputPlaceholder: "Type your translation...",
    toggleLabel: "Daily streak reminder",
    progressValue: 85,
    alertTitle: "Daily Goal Almost Complete",
    alertDescription: "Earn 15 more XP to keep your 365-day streak alive.",
    tabs: [
      {
        value: "path",
        label: "Learning Path",
        summary: "Chunky 2px borders with physical bottom-lip elevation and playful spring motion.",
      },
      {
        value: "leagues",
        label: "Diamond League",
        summary: "Feather Green #58CC02 with bold uppercase buttons and generous 13px corners.",
      },
    ],
    metrics: [
      { label: "Total XP", value: "24,850", delta: "+120 today" },
      { label: "Streak", value: "365d", delta: "Frozen x2" },
      { label: "Accuracy", value: "96%", delta: "Unit 14" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#58CC02", neutral: "#777777" },
      typography: {
        fontFamily: { sans: ["Nunito", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        border: { light: "#E5E5E5" },
      },
      surface: {
        material: "matte",
        border: { width: 2, style: "solid", opacity: 1, colorMode: "subtle" },
        elevation: { model: "bottom-lip", intensity: 1, offsetScale: 1 },
      },
      motion: { profile: "playful" },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
      },
    },
  },
  {
    id: "gumroad",
    name: "Gumroad",
    subtitle: "Neo-Brutalist · 2px Black Borders · Hard Offset Shadows",
    icon: "bag",
    avatarName: "Sahil Lavingia",
    badgeLabel: "$49 License",
    primaryAction: "I Want This!",
    secondaryAction: "Preview",
    inputPlaceholder: "Enter email for receipt...",
    toggleLabel: "Include team seat bundle",
    progressValue: 68,
    alertTitle: "Creator Payout Sent",
    alertDescription: "Weekly earnings of $6,420.00 deposited via direct transfer.",
    tabs: [
      {
        value: "product",
        label: "Product",
        summary: "Unapologetic #FF90E8 bubblegum pink with #000000 2px strokes and hard shadows.",
      },
      {
        value: "reviews",
        label: "Reviews",
        summary: "Warm #F4F4F0 paper canvas, crisp 4px corners, and high-contrast outline badges.",
      },
    ],
    metrics: [
      { label: "Sales (30d)", value: "1,192", delta: "+24%" },
      { label: "Conversion", value: "6.8%", delta: "+1.1%" },
      { label: "Rating", value: "4.95", delta: "312 reviews" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "neo-brutalist",
      palette: { brand: "#FF90E8", neutral: "#000000" },
      typography: {
        fontFamily: { sans: ["Mabry Pro", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 5 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F4F4F0" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#000000" },
        border: { light: "#000000" },
      },
      surface: {
        border: { width: 2, style: "solid", opacity: 1, colorMode: "foreground" },
        elevation: { model: "hard-offset", intensity: 1, offsetScale: 1, shadowTint: "foreground" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "pill" },
        tabs: { variant: "pill" },
      },
    },
  },
  {
    id: "teenage-engineering",
    name: "Teenage Engineering",
    subtitle: "Industrial Skeuomorphic · Signal Orange · Mono Uppercase UI",
    icon: "soundwave",
    avatarName: "Jesper Kouthoofd",
    badgeLabel: "OP-XY 124 BPM",
    primaryAction: "REC TAPE",
    secondaryAction: "SHIFT",
    inputPlaceholder: "PATCH 04 / SYNTH LEAD",
    toggleLabel: "SYNC MIDI CLOCK OUT",
    progressValue: 62,
    alertTitle: "TAPE TRACK 02 ARMED",
    alertDescription: "48KHZ STEREO INPUT ACTIVE · ZERO-LATENCY MONITOR ENABLED.",
    tabs: [
      {
        value: "synth",
        label: "SYNTH",
        summary:
          "Anodized warm gray chassis (#E8E8E4) with tactile bevel elevation and #FF5500 keycaps.",
      },
      {
        value: "mixer",
        label: "MIXER",
        summary: "Monospace uppercase UI labels, sharp badges, and square hardware avatars.",
      },
    ],
    metrics: [
      { label: "TEMPO", value: "124.0", delta: "INT CLK" },
      { label: "GAIN", value: "-3.2dB", delta: "CLEAN" },
      { label: "POLYPHONY", value: "16 VOX", delta: "DSP 41%" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "skeuomorphic",
      palette: { brand: "#FF5500", neutral: "#6B6B66" },
      typography: { fontFamily: { sans: ["Inter", "Helvetica Neue", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#E8E8E4" },
        surface: { light: "#F4F4F0" },
        surfaceRecessed: { light: "#DCDCD6" },
        border: { light: "#BDBDB6" },
      },
      typographyScale: {
        roles: { body: "sans", heading: "sans", ui: "mono" },
        headingTransform: "uppercase",
        uiTransform: "uppercase",
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "segmented" },
        avatar: { shape: "square" },
      },
    },
  },
  {
    id: "new-york-times",
    name: "The New York Times",
    subtitle: "Editorial Serif · Sharp 1px Corners · Ink-on-Paper Rules",
    icon: "newspaper",
    avatarName: "Dean Baquet",
    badgeLabel: "Morning Briefing",
    primaryAction: "Subscribe",
    secondaryAction: "Save Article",
    inputPlaceholder: "Search archive since 1851...",
    toggleLabel: "Deliver Daily Briefing email",
    progressValue: 48,
    alertTitle: "Live Coverage Updating",
    alertDescription:
      "Correspondents in Washington and London are filing updates every 10 minutes.",
    tabs: [
      {
        value: "front-page",
        label: "Front Page",
        summary:
          "Editorial serif headings and body prose set against crisp #DFDFDF hairline rules.",
      },
      {
        value: "opinion",
        label: "Opinion",
        summary: "Monochrome #121212 ink, sharp 1px corners, and underline section navigation.",
      },
    ],
    metrics: [
      { label: "Subscribers", value: "11.4M", delta: "+210k Q3" },
      { label: "Read Time", value: "6 min", delta: "Feature" },
      { label: "Edition", value: "Vol. 176", delta: "Print + Web" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#121212", neutral: "#666666" },
      typography: { fontFamily: { sans: ["Inter", "Helvetica Neue", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#121212" },
        border: { light: "#DFDFDF" },
      },
      typographyScale: {
        roles: { body: "serif", heading: "serif", ui: "sans" },
        headingLetterSpacing: -0.02,
      },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "underline" },
      },
    },
  },
  {
    id: "raycast",
    name: "Raycast",
    subtitle: "Frosted Acrylic Dark · Coral Red Accent · Command Launcher",
    icon: "command",
    avatarName: "Thomas Paul Mann",
    badgeLabel: "Pro Extensions",
    primaryAction: "Run Command",
    secondaryAction: "Configure",
    inputPlaceholder: "Search commands & extensions...",
    toggleLabel: "Global hotkey Cmd+Space",
    progressValue: 88,
    alertTitle: "Extension Store Synced",
    alertDescription: "14 installed extensions updated to the latest Raycast API runtime.",
    tabs: [
      {
        value: "commands",
        label: "Commands",
        summary: "Frosted acrylic dark glass (opacity 0.72, blur 24px) over deep #121214 backdrop.",
      },
      {
        value: "snippets",
        label: "Snippets",
        summary: "Vibrant #FF6363 coral accent, segmented tabs, and rounded glass cards.",
      },
    ],
    metrics: [
      { label: "Launch Time", value: "12ms", delta: "Native" },
      { label: "Extensions", value: "1,850", delta: "Store" },
      { label: "Daily Runs", value: "214", delta: "+18%" },
    ],
    usesAmbientBackdrop: true,
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#FF6363", neutral: "#9E9EA9" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#121214" },
        surface: { dark: "#1C1C21" },
      },
      surface: { translucency: { opacity: 0.72, blur: 24, saturation: 1.5, tintStrength: 0.08 } },
      typographyScale: { headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "glass" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "github-primer",
    name: "GitHub (Primer)",
    subtitle: "Outlined Light · Merge Green · Structured Code Review UI",
    icon: "github",
    avatarName: "Mona Octocat",
    badgeLabel: "Checks Passed",
    primaryAction: "Merge Pull Request",
    secondaryAction: "Add Review",
    inputPlaceholder: "Filter branches or PRs...",
    toggleLabel: "Delete branch after merge",
    progressValue: 100,
    alertTitle: "All 14 Status Checks Passed",
    alertDescription: "Branch protection satisfied with 2 approving code owner reviews.",
    tabs: [
      {
        value: "conversation",
        label: "Conversation",
        summary: "Clean #FFFFFF canvas with #F6F8FA recessed headers and #D0D7DE borders.",
      },
      {
        value: "files",
        label: "Files Changed",
        summary: "Exact Primer #1F883D merge green, 6px corners, underline tabs, and pill badges.",
      },
    ],
    metrics: [
      { label: "CI Checks", value: "14/14", delta: "Passing" },
      { label: "Diff Lines", value: "+482", delta: "-119" },
      { label: "Reviewers", value: "2/2", delta: "Approved" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#1F883D", neutral: "#656D76" },
      typography: {
        fontFamily: {
          sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Inter", "sans-serif"],
        },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF", dark: "#0D1117" },
        surfaceRecessed: { light: "#F6F8FA", dark: "#161B22" },
        border: { light: "#D0D7DE", dark: "#30363D" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "figma",
    name: "Figma",
    subtitle: "Compact Dark Inspector · Canvas Blue · Dense Property Panels",
    icon: "layers",
    avatarName: "Dylan Field",
    badgeLabel: "Auto Layout",
    primaryAction: "Publish Library",
    secondaryAction: "Inspect CSS",
    inputPlaceholder: "Frame 1440 x 900 · Fill",
    toggleLabel: "Clip content inside frame",
    progressValue: 76,
    alertTitle: "12 Component Updates Ready",
    alertDescription: "Variables and token modes synced cleanly across 3 brand collections.",
    tabs: [
      {
        value: "design",
        label: "Design",
        summary:
          "Compact density (0.88 height ratio) with #1E1E1E canvas and #2C2C2C inspector panels.",
      },
      {
        value: "prototype",
        label: "Prototype",
        summary: "Crisp #0D99FF selection blue, #383838 borders, and segmented inspector tabs.",
      },
    ],
    metrics: [
      { label: "Components", value: "126", delta: "Published" },
      { label: "Variables", value: "412", delta: "4 modes" },
      { label: "FPS", value: "60 fps", delta: "WebGL2" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#0D99FF", neutral: "#B3B3B3" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 13 },
      geometry: { spacingUnit: 4, radiusBase: 7 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#1E1E1E" },
        surface: { dark: "#2C2C2C" },
        surfaceRecessed: { dark: "#252525" },
        border: { dark: "#383838" },
      },
      geometryScale: { density: "compact", controlHeightRatio: 0.88 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "segmented" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "airbnb",
    name: "Airbnb",
    subtitle: "Elevated Hospitality · Rausch Coral · Generous Pill Controls",
    icon: "house",
    avatarName: "Brian Chesky",
    badgeLabel: "Guest Favorite",
    primaryAction: "Reserve",
    secondaryAction: "Save",
    inputPlaceholder: "Kyoto · Oct 14 – Oct 19 · 2 guests",
    toggleLabel: "Display total price before taxes",
    progressValue: 92,
    alertTitle: "Rare Find in Higashiyama",
    alertDescription: "This restored machiya townhouse is booked 92% of the season.",
    tabs: [
      {
        value: "stays",
        label: "Stays",
        summary:
          "Warm hospitality feel with #FF385C Rausch pills, 12px cards, and #DDDDDD outlines.",
      },
      {
        value: "experiences",
        label: "Experiences",
        summary:
          "Deep #222222 typography with -0.02em heading tracking and soft elevation shadows.",
      },
    ],
    metrics: [
      { label: "Nightly Rate", value: "$248", delta: "5 nights" },
      { label: "Rating", value: "4.98", delta: "184 reviews" },
      { label: "Superhost", value: "7 yrs", delta: "99% reply" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#FF385C", neutral: "#717171" },
      typography: {
        fontFamily: { sans: ["Circular", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#222222" },
        border: { light: "#DDDDDD" },
      },
      typographyScale: { headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "pill" },
        card: { emphasis: "outline" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "bloomberg-terminal",
    name: "Bloomberg Terminal",
    subtitle: "Zero-Radius CRT · Amber on Pure Black · Instant Monospace Execution",
    icon: "terminal",
    avatarName: "TRADER DESK 04",
    badgeLabel: "LIVE FEED",
    primaryAction: "EXECUTE ORDER",
    secondaryAction: "LOAD DESK",
    inputPlaceholder: "AAPL US EQUITY <GO>",
    toggleLabel: "STREAM LEVEL-2 ORDER BOOK",
    progressValue: 91,
    alertTitle: "MARKET FEED SYNCHRONIZED",
    alertDescription: "NYSE / NASDAQ CONSOLIDATED TAPE ACTIVE · LATENCY 0.42MS.",
    tabs: [
      {
        value: "equity",
        label: "EQUITY",
        summary:
          "Zero-radius #000000 CRT canvas with #FFB000 amber phosphor text and #FF9800 rules.",
      },
      {
        value: "rates",
        label: "FIXED INC",
        summary: "Instant motion profile, compact 0.85 ratio, all-mono uppercase typography.",
      },
    ],
    metrics: [
      { label: "SPX INDEX", value: "5,942.18", delta: "+0.84%" },
      { label: "US 10Y YLD", value: "4.182%", delta: "-3.2 BP" },
      { label: "VWAP FILL", value: "99.94%", delta: "0.42MS" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "terminal",
      palette: { brand: "#FF9800", neutral: "#757575" },
      typography: {
        fontFamily: { sans: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"] },
        baseSize: 13,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#0A0A0A" },
        surfaceRecessed: { dark: "#050505" },
        foreground: { dark: "#FFB000" },
        border: { dark: "#FF9800" },
        semantic: { success: "#00C853", danger: "#FF3D00", info: "#29B6F6" },
      },
      geometryScale: { density: "compact", controlHeightRatio: 0.85 },
      typographyScale: {
        roles: { body: "mono", heading: "mono", ui: "mono" },
        headingTransform: "uppercase",
        uiTransform: "uppercase",
      },
      motion: { profile: "instant" },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "sharp",
          fontWeight: "bold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
      },
    },
  },
];

const HOLDOUT_BRAND_PROFILES: readonly BrandProfile[] = [
  {
    id: "anthropic-claude",
    name: "Anthropic / Claude",
    subtitle: "Warm Parchment · Terracotta Clay · Editorial Serif Headings",
    icon: "stars",
    avatarName: "Dario Amodei",
    badgeLabel: "Claude Opus",
    primaryAction: "Start Chat",
    secondaryAction: "Artifacts",
    inputPlaceholder: "Ask Claude to analyze this architecture...",
    toggleLabel: "Extended thinking mode",
    progressValue: 84,
    alertTitle: "Project Knowledge Indexed",
    alertDescription: "18 specification documents are grounded in the active 200k context window.",
    tabs: [
      {
        value: "workbench",
        label: "Workbench",
        summary:
          "Warm parchment #F5F4EF canvas with serif display hierarchy and terracotta #D97757 CTAs.",
      },
      {
        value: "artifacts",
        label: "Artifacts",
        summary: "Restrained #E2DFD5 outlines, generous 10px corners, and calm paper surface tone.",
      },
    ],
    metrics: [
      { label: "Context Used", value: "42.8k", delta: "21% cap" },
      { label: "First Token", value: "310ms", delta: "Streaming" },
      { label: "Citations", value: "14", delta: "Verified" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#D97757", neutral: "#6B685E" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 15 },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F5F4EF" },
        surface: { light: "#FAF9F5" },
        surfaceRecessed: { light: "#EEECE4" },
        foreground: { light: "#191918" },
        border: { light: "#E2DFD5" },
      },
      typographyScale: {
        fontFamily: { serif: ["Newsreader", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
        headingLetterSpacing: -0.02,
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "slack",
    name: "Slack",
    subtitle: "Aubergine Workspace · Structured Channels · Rounded Avatars",
    icon: "slack",
    avatarName: "Stewart Butterfield",
    badgeLabel: "Huddle Live",
    primaryAction: "Send Message",
    secondaryAction: "Start Huddle",
    inputPlaceholder: "Message #design-systems-release",
    toggleLabel: "Notify channel on deploy",
    progressValue: 74,
    alertTitle: "Workflow Automation Triggered",
    alertDescription: "Release checklist posted to #eng-announcements with 6 approvals collected.",
    tabs: [
      {
        value: "messages",
        label: "Messages",
        summary:
          "Signature #611F69 aubergine accents over clean #FFFFFF channels and #F8F8F8 rails.",
      },
      {
        value: "canvas",
        label: "Canvas",
        summary:
          "Crisp #DDDDDD dividers, medium-radius cards, and square-rounded workspace avatars.",
      },
    ],
    metrics: [
      { label: "Active Members", value: "312", delta: "+18 today" },
      { label: "Threads", value: "47", delta: "9 unread" },
      { label: "Huddle Audio", value: "HD", delta: "22ms RTT" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#611F69", neutral: "#616061" },
      typography: {
        fontFamily: { sans: ["Lato", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F8F8F8" },
        foreground: { light: "#1D1C1D" },
        border: { light: "#DDDDDD" },
        semantic: { success: "#007A5A", warning: "#ECB22E", danger: "#E01E5A", info: "#1264A3" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "netflix",
    name: "Netflix",
    subtitle: "Borderless Cinema Dark · Signal Red · Tight Poster Corners",
    icon: "film",
    avatarName: "Ted Sarandos",
    badgeLabel: "4K Dolby Vision",
    primaryAction: "Play Episode",
    secondaryAction: "My List",
    inputPlaceholder: "Titles, people, genres...",
    toggleLabel: "Autoplay next episode",
    progressValue: 66,
    alertTitle: "Downloaded for Offline Viewing",
    alertDescription: "Season 4 (8 episodes) stored in High Quality on Living Room Apple TV.",
    tabs: [
      {
        value: "episodes",
        label: "Episodes",
        summary: "Zero-border cinematic dark layers (#141414 -> #1F1F1F) anchored by #E50914 red.",
      },
      {
        value: "trailers",
        label: "Trailers & More",
        summary: "Compact 4px radii, sharp uppercase metadata badges, and borderless tonal cards.",
      },
    ],
    metrics: [
      { label: "Stream Rate", value: "18.4 Mbps", delta: "4K HDR" },
      { label: "Match Score", value: "99%", delta: "Top Pick" },
      { label: "Spatial Audio", value: "Atmos", delta: "Active" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#E50914", neutral: "#B3B3B3" },
      typography: {
        fontFamily: { sans: ["Netflix Sans", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#141414" },
        surface: { dark: "#1F1F1F" },
        surfaceRecessed: { dark: "#2A2A2A" },
        foreground: { dark: "#FFFFFF" },
      },
      surface: { border: { width: 0, style: "none" }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "soft", radius: "sm" },
        badge: { emphasis: "solid", shape: "sharp", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "shopify-polaris",
    name: "Shopify (Polaris)",
    subtitle: "Merchant Admin Light · Emerald Commerce · Soft Layered Cards",
    icon: "shop",
    avatarName: "Tobi Lutke",
    badgeLabel: "Store Online",
    primaryAction: "Fulfill Order",
    secondaryAction: "Print Label",
    inputPlaceholder: "Search orders #10482, products...",
    toggleLabel: "Automatic tax calculation",
    progressValue: 88,
    alertTitle: "Checkout Conversion Up 14%",
    alertDescription: "Shop Pay accelerated checkout accounted for 62% of orders in the last 24h.",
    tabs: [
      {
        value: "orders",
        label: "Orders",
        summary: "Elevated white merchant cards over #F1F1F1 canvas with #008060 Polaris green.",
      },
      {
        value: "inventory",
        label: "Inventory",
        summary: "Tabular currency figures, soft pill status badges, and subtle #E3E3E3 strokes.",
      },
    ],
    metrics: [
      { label: "Total Sales", value: "$38,420", delta: "+14.2%" },
      { label: "Orders", value: "418", delta: "36 pending" },
      { label: "AOV", value: "$91.91", delta: "+$4.10" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#008060", neutral: "#616161" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F1F1F1" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F7F7" },
        foreground: { light: "#303030" },
        border: { light: "#E3E3E3" },
      },
      surface: { elevation: { model: "layered-shadow", intensity: 0.45 } },
      typographyScale: { tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "twitch",
    name: "Twitch",
    subtitle: "Broadcast Dark · Electric Violet · Uppercase Live Badges",
    icon: "twitch",
    avatarName: "Dan Clancy",
    badgeLabel: "Live",
    primaryAction: "Subscribe",
    secondaryAction: "Follow",
    inputPlaceholder: "Send a message in stream chat...",
    toggleLabel: "Low-latency broadcast mode",
    progressValue: 79,
    alertTitle: "Hype Train Level 4 Active",
    alertDescription: "142 community gifted subs in the last 3 minutes · 1.8x emote multiplier.",
    tabs: [
      {
        value: "stream",
        label: "Stream",
        summary: "Deep #0E0E10 studio dark surfaces paired with #9146FF violet actions.",
      },
      {
        value: "schedule",
        label: "Schedule",
        summary: "Uppercase badges (defaults.badge.textTransform) with natural-case buttons.",
      },
    ],
    metrics: [
      { label: "Viewers", value: "28.4k", delta: "+3.2k" },
      { label: "Bitrate", value: "6,000k", delta: "1080p60" },
      { label: "Latency", value: "1.9s", delta: "Low" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#9146FF", neutral: "#ADADB8" },
      typography: {
        fontFamily: { sans: ["Roobert", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#0E0E10" },
        surface: { dark: "#18181B" },
        surfaceRecessed: { dark: "#1F1F23" },
        foreground: { dark: "#EFEFF1" },
        border: { dark: "#2F2F35" },
        semantic: { danger: "#EB0400" },
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "semibold",
          textTransform: "none",
        },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "outline", radius: "sm" },
        badge: { emphasis: "solid", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "robinhood",
    name: "Robinhood",
    subtitle: "Clean Market White · Electric Green Pills · Tabular Tickers",
    icon: "graph-up-arrow",
    avatarName: "Vlad Tenev",
    badgeLabel: "24 Hour Market",
    primaryAction: "Buy NVDA",
    secondaryAction: "Watchlist",
    inputPlaceholder: "Search stocks, ETFs, options...",
    toggleLabel: "Reinvest dividends automatically",
    progressValue: 91,
    alertTitle: "Limit Order Filled",
    alertDescription: "Bought 25 shares of NVDA at $134.80 · Instant deposit settled.",
    tabs: [
      {
        value: "investing",
        label: "Investing",
        summary: "Crisp white #FFFFFF canvas, hairline #E3E9ED borders, and #00C805 pill CTAs.",
      },
      {
        value: "options",
        label: "Options",
        summary: "Tabular numerals lock live portfolio tickers in vertical alignment.",
      },
    ],
    metrics: [
      { label: "Portfolio", value: "$84,219", delta: "+$1,420" },
      { label: "Day Return", value: "+1.71%", delta: "After hrs" },
      { label: "Buying Power", value: "$12,500", delta: "Instant" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#00C805", neutral: "#6A7278" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F5F8FA" },
        foreground: { light: "#000000" },
        border: { light: "#E3E9ED" },
        semantic: { success: "#00C805", danger: "#FF5000" },
      },
      typographyScale: { headingLetterSpacing: -0.025, tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "reddit",
    name: "Reddit",
    subtitle: "Community Feed · Orangered Pills · Extra-Large Card Radii",
    icon: "reddit",
    avatarName: "u/spez",
    badgeLabel: "r/designsystems",
    primaryAction: "Create Post",
    secondaryAction: "Join",
    inputPlaceholder: "Search Reddit communities...",
    toggleLabel: "Sort comments by Best",
    progressValue: 73,
    alertTitle: "Community Highlights Pinned",
    alertDescription: "Weekly Design Token Critique thread has 418 comments and 96% upvote ratio.",
    tabs: [
      {
        value: "hot",
        label: "Hot",
        summary: "Generous xl card corners (defaults.card.radius: xl) with #FF4500 pill controls.",
      },
      {
        value: "top",
        label: "Top Today",
        summary: "Soft #F6F8F9 recessed pill search bar paired with #E5EBEE feed dividers.",
      },
    ],
    metrics: [
      { label: "Upvotes", value: "4.8k", delta: "96% ratio" },
      { label: "Online", value: "1,940", delta: "Active" },
      { label: "Comments", value: "418", delta: "+64 hr" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#FF4500", neutral: "#576F76" },
      typography: {
        fontFamily: { sans: ["IBM Plex Sans", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F6F8F9" },
        foreground: { light: "#0F1A1C" },
        border: { light: "#E5EBEE" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "outline", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "arc-browser",
    name: "Arc Browser",
    subtitle: "Frosted Space Chrome · Indigo Tint · Glass Tab Surfaces",
    icon: "compass",
    avatarName: "Josh Miller",
    badgeLabel: "Space · Design",
    primaryAction: "New Tab",
    secondaryAction: "Split View",
    inputPlaceholder: "Cmd+T · Jump to tab or URL...",
    toggleLabel: "Auto-archive tabs after 12 hours",
    progressValue: 81,
    alertTitle: "Arc Boost Active",
    alertDescription: "Custom typography and focus-mode layout applied cleanly to 3 pinned tabs.",
    tabs: [
      {
        value: "pinned",
        label: "Pinned",
        summary: "Frosted translucent chrome (opacity 0.64, blur 26px) tinted over ambient mesh.",
      },
      {
        value: "today",
        label: "Today",
        summary: "Glass tab switcher, generous 12px geometry, and playful periwinkle #4A6CF7.",
      },
    ],
    metrics: [
      { label: "Open Spaces", value: "4", delta: "Synced" },
      { label: "Pinned Tabs", value: "9", delta: "Favorites" },
      { label: "Boosts", value: "6", delta: "Enabled" },
    ],
    usesAmbientBackdrop: true,
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#4A6CF7", neutral: "#6E748B" },
      typography: {
        fontFamily: { sans: ["Inter", "-apple-system", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#EEF1FF" },
        surface: { light: "#FFFFFF" },
        foreground: { light: "#1A1E2E" },
      },
      surface: { translucency: { opacity: 0.64, blur: 26, saturation: 1.7, tintStrength: 0.12 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "glass", shape: "rounded" },
        card: { emphasis: "glass", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "glass" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "aesop",
    name: "Aesop",
    subtitle: "Apothecary Cream · Zero-Radius Editorial · Quiet Charcoal Ink",
    icon: "droplet",
    avatarName: "Dennis Paphitis",
    badgeLabel: "Formulation 04",
    primaryAction: "Add to Cart",
    secondaryAction: "Consult",
    inputPlaceholder: "Search skin, hair, and home formulations...",
    toggleLabel: "Include complimentary cotton bag",
    progressValue: 60,
    alertTitle: "Complimentary Samples Selected",
    alertDescription: "Two 2mL apothecary vials will accompany your order from Melbourne dispatch.",
    tabs: [
      {
        value: "ingredients",
        label: "Key Ingredients",
        summary: "Warm #FFFEF2 apothecary paper with #333333 charcoal ink and crisp 0px corners.",
      },
      {
        value: "ritual",
        label: "Application",
        summary: "Serif editorial titles, wide +0.01em UI tracking, and sharp outline badges.",
      },
    ],
    metrics: [
      { label: "Volume", value: "500 mL", delta: "Amber Glass" },
      { label: "Aroma", value: "Woody", delta: "Cedar · Vetiver" },
      { label: "Skin Type", value: "All", delta: "Daily" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#333333", neutral: "#666660" },
      typography: {
        fontFamily: { sans: ["Suisse Intl", "Inter", "Helvetica Neue", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFEF2" },
        surface: { light: "#FFFEF2" },
        surfaceRecessed: { light: "#F6F5E8" },
        foreground: { light: "#333333" },
        border: { light: "#D6D5C9" },
      },
      typographyScale: {
        fontFamily: { serif: ["Suisse Works", "Georgia", "serif"] },
        roles: { body: "sans", heading: "serif", ui: "sans" },
        letterSpacingOffset: 0.01,
      },
      defaults: {
        button: { emphasis: "solid", shape: "sharp", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline", radius: "none" },
        badge: { emphasis: "outline", shape: "sharp" },
        tabs: { variant: "underline" },
        avatar: { shape: "square" },
      },
    },
  },
  {
    id: "nothing-os",
    name: "Nothing OS",
    subtitle: "Zero-Radius Cards · Signal Red · Pill Controls & Dot-Matrix Mono",
    icon: "record-circle",
    avatarName: "Carl Pei",
    badgeLabel: "Glyph Matrix",
    primaryAction: "Activate Glyph",
    secondaryAction: "Essential",
    inputPlaceholder: "SEARCH WIDGETS & GLYPHS...",
    toggleLabel: "Flip to Glyph silent mode",
    progressValue: 77,
    alertTitle: "GLYPH INTERFACE CALIBRATED",
    alertDescription: "33 LED zones synced to ambient luminance and timer progress ring.",
    tabs: [
      {
        value: "glyphs",
        label: "GLYPHS",
        summary:
          "Stark radiusBase: 0 and card.radius: none contrasted with pill buttons in #D71921.",
      },
      {
        value: "widgets",
        label: "WIDGETS",
        summary: "Monospace uppercase headings and UI over pure #000000 OLED canvas.",
      },
    ],
    metrics: [
      { label: "BATTERY", value: "86%", delta: "28H LEFT" },
      { label: "GLYPH LEDS", value: "33", delta: "ACTIVE" },
      { label: "REFRESH", value: "120HZ", delta: "LTPO" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#D71921", neutral: "#8E8E93" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 0 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#0D0D0F" },
        surfaceRecessed: { dark: "#161618" },
        foreground: { dark: "#FFFFFF" },
        border: { dark: "#2E2E32" },
      },
      typographyScale: {
        fontFamily: { mono: ["NDot", "JetBrains Mono", "ui-monospace", "monospace"] },
        roles: { body: "sans", heading: "mono", ui: "mono" },
        headingTransform: "uppercase",
      },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "pill",
          fontWeight: "semibold",
          textTransform: "uppercase",
        },
        input: { emphasis: "outline", shape: "sharp" },
        card: { emphasis: "outline", radius: "none" },
        badge: { emphasis: "outline", shape: "pill", textTransform: "uppercase" },
        tabs: { variant: "segmented" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "windows-11-fluent",
    name: "Windows 11 (Fluent)",
    subtitle: "Mica Acrylic Light · Fluent Azure · Subtle Hairline Elevation",
    icon: "windows",
    avatarName: "Satya Nadella",
    badgeLabel: "Fluent 2",
    primaryAction: "Apply Settings",
    secondaryAction: "Troubleshoot",
    inputPlaceholder: "Find a setting...",
    toggleLabel: "Snap windows automatically",
    progressValue: 90,
    alertTitle: "Windows Update Current",
    alertDescription: "Security intelligence and GPU display drivers verified 12 minutes ago.",
    tabs: [
      {
        value: "system",
        label: "System",
        summary:
          "Mica-inspired frosted acrylic (opacity 0.78, blur 30px) with #0067C0 Fluent blue.",
      },
      {
        value: "personalization",
        label: "Personalization",
        summary: "Clean 8px rounded geometry, medium card radius, and crisp #E5E5E5 strokes.",
      },
    ],
    metrics: [
      { label: "Display", value: "4K HDR", delta: "150% scale" },
      { label: "NPU Load", value: "14%", delta: "45 TOPS" },
      { label: "Storage", value: "612 GB", delta: "Free" },
    ],
    usesAmbientBackdrop: true,
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#0067C0", neutral: "#5D5D5D" },
      typography: {
        fontFamily: { sans: ["Segoe UI Variable", "Segoe UI", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F3F3F3" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F9F9F9" },
        foreground: { light: "#1B1B1B" },
        border: { light: "#E5E5E5" },
      },
      surface: { translucency: { opacity: 0.78, blur: 30, saturation: 1.25, tintStrength: 0.06 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "glass", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "nintendo-eshop",
    name: "Nintendo eShop",
    subtitle: "Playful Storefront · Nintendo Red · Bouncy Pill Actions",
    icon: "dpad-fill",
    avatarName: "Shigeru Miyamoto",
    badgeLabel: "Gold Points",
    primaryAction: "Proceed to Purchase",
    secondaryAction: "Wish List",
    inputPlaceholder: "Search Switch titles & DLC...",
    toggleLabel: "Pre-load digital release automatically",
    progressValue: 68,
    alertTitle: "300 Gold Points Eligible",
    alertDescription: "Earn $3.00 in eShop credit automatically when downloading this title.",
    tabs: [
      {
        value: "featured",
        label: "Featured",
        summary: "Joyful #E60012 red accents, playful spring physics, and tactile elevated cards.",
      },
      {
        value: "deals",
        label: "Great Deals",
        summary: "Friendly Nunito sans, bold pill CTAs, and crisp uppercase storefront badges.",
      },
    ],
    metrics: [
      { label: "Download Size", value: "14.2 GB", delta: "MicroSD OK" },
      { label: "Players", value: "1–4", delta: "Local + Online" },
      { label: "Gold Points", value: "300", delta: "5% back" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#E60012", neutral: "#484848" },
      typography: {
        fontFamily: { sans: ["Nunito", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 10 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F5F5F5" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#EFEFEF" },
        foreground: { light: "#2B2B2B" },
        border: { light: "#E0E0E0" },
      },
      surface: { elevation: { model: "layered-shadow", intensity: 0.7, shadowTint: "neutral" } },
      motion: { profile: "playful" },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "solid", shape: "pill", textTransform: "uppercase" },
        tabs: { variant: "pill" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "supabase",
    name: "Supabase",
    subtitle: "Developer Bento Dark · Postgres Emerald · Crisp Hairlines",
    icon: "database",
    avatarName: "Paul Copplestone",
    badgeLabel: "Postgres 16",
    primaryAction: "Run SQL Query",
    secondaryAction: "New Migration",
    inputPlaceholder: "SELECT * FROM public.profiles LIMIT 50;",
    toggleLabel: "Enforce Row Level Security (RLS)",
    progressValue: 95,
    alertTitle: "Branch Preview Ready",
    alertDescription: "Zero-downtime migration applied to preview-pr-412 in us-east-1.",
    tabs: [
      {
        value: "tables",
        label: "Table Editor",
        summary: "Developer dark #121212 canvas, #1C1C1C panels, and #3ECF8E emerald primary CTAs.",
      },
      {
        value: "realtime",
        label: "Realtime",
        summary: "Compact 6px geometry, #2E2E2E bento dividers, and tight -0.02em headings.",
      },
    ],
    metrics: [
      { label: "Query P95", value: "3.4ms", delta: "Indexed" },
      { label: "Connections", value: "42/200", delta: "Supavisor" },
      { label: "RLS Policies", value: "28", delta: "Enforced" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "bento",
      palette: { brand: "#3ECF8E", neutral: "#898989" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#121212" },
        surface: { dark: "#1C1C1C" },
        surfaceRecessed: { dark: "#161616" },
        foreground: { dark: "#EDEDED" },
        border: { dark: "#2E2E2E" },
      },
      typographyScale: { headingLetterSpacing: -0.02 },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "medium" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "rounded" },
        tabs: { variant: "underline" },
        avatar: { shape: "rounded" },
      },
    },
  },
  {
    id: "medium",
    name: "Medium",
    subtitle: "Reading Serif · Pure White Canvas · Classic Green Pill Actions",
    icon: "medium",
    avatarName: "Tony Stubblebine",
    badgeLabel: "Staff Pick",
    primaryAction: "Publish Story",
    secondaryAction: "Follow",
    inputPlaceholder: "Search stories, topics, and writers...",
    toggleLabel: "Meter story for Partner Program",
    progressValue: 54,
    alertTitle: "Featured in Design Systems",
    alertDescription: "Your essay reached 12,400 reads with an average 68% read-through ratio.",
    tabs: [
      {
        value: "for-you",
        label: "For You",
        summary: "Uncluttered #FFFFFF reading surface with Charter serif prose and #1A8917 pills.",
      },
      {
        value: "following",
        label: "Following",
        summary: "Restrained #E6E6E6 hairlines, small card corners, and serene editorial rhythm.",
      },
    ],
    metrics: [
      { label: "Reads (7d)", value: "12.4k", delta: "+31%" },
      { label: "Read Ratio", value: "68%", delta: "High" },
      { label: "Claps", value: "2,910", delta: "412 fans" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#1A8917", neutral: "#6B6B6B" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 6 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F9F9F9" },
        foreground: { light: "#242424" },
        border: { light: "#E6E6E6" },
      },
      typographyScale: {
        fontFamily: { serif: ["Charter", "Georgia", "serif"] },
        roles: { body: "serif", heading: "serif", ui: "sans" },
        headingLetterSpacing: -0.02,
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "medium" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "outline", radius: "sm" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "miro",
    name: "Miro",
    subtitle: "Whiteboard Studio · Solar Yellow & Deep Navy · Elevated Toolbars",
    icon: "sticky",
    avatarName: "Andrey Khusid",
    badgeLabel: "14 Cursors Live",
    primaryAction: "Share Board",
    secondaryAction: "Present",
    inputPlaceholder: "Search sticky notes, frames, diagrams...",
    toggleLabel: "Show collaborator cursors",
    progressValue: 71,
    alertTitle: "Voting Session Complete",
    alertDescription: "Top 3 product workshop clusters ranked by 18 participants in 4 minutes.",
    tabs: [
      {
        value: "frames",
        label: "Frames",
        summary: "Signature #FFD02F Miro yellow with deep #050038 navy ink and lifted tool cards.",
      },
      {
        value: "templates",
        label: "Templates",
        summary:
          "Soft #F5F5F7 dot-grid canvas paired with rounded pills and crisp #E2E4EC outlines.",
      },
    ],
    metrics: [
      { label: "Sticky Notes", value: "284", delta: "12 frames" },
      { label: "Participants", value: "14", delta: "Editing" },
      { label: "Zoom", value: "100%", delta: "60 fps" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "elevated",
      palette: { brand: "#FFD02F", neutral: "#656B81" },
      typography: {
        fontFamily: { sans: ["Roobert", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#F5F5F7" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#EFEFF3" },
        foreground: { light: "#050038" },
        border: { light: "#E2E4EC" },
        semantic: { info: "#4262FF" },
      },
      surface: { elevation: { model: "layered-shadow", intensity: 0.6 } },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "playstation-5",
    name: "PlayStation 5",
    subtitle: "Midnight Console Glass · Ambient Blue Glow · Pill Controls",
    icon: "playstation",
    avatarName: "Hermes Studio",
    badgeLabel: "PS5 Pro Enhanced",
    primaryAction: "Play Game",
    secondaryAction: "Activity",
    inputPlaceholder: "Search PlayStation Store & trophies...",
    toggleLabel: "DualSense adaptive triggers",
    progressValue: 86,
    alertTitle: "Cloud Save Synchronized",
    alertDescription: "Latest progress uploaded via PlayStation Plus · 4K 60fps Performance Mode.",
    tabs: [
      {
        value: "games",
        label: "Games",
        summary:
          "Frosted dark console panels with #0070D1 ambient glow over deep midnight backdrop.",
      },
      {
        value: "trophies",
        label: "Trophies",
        summary: "Pill buttons, frosted glass inputs, and uppercase console status pills.",
      },
    ],
    metrics: [
      { label: "Frame Rate", value: "60 fps", delta: "VRR On" },
      { label: "Trophies", value: "42/50", delta: "84% Gold" },
      { label: "SSD Free", value: "418 GB", delta: "NVMe Gen4" },
    ],
    usesAmbientBackdrop: true,
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#0070D1", neutral: "#9AA5B8" },
      typography: {
        fontFamily: { sans: ["SST", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 12 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#070B14" },
        surface: { dark: "#111827" },
        surfaceRecessed: { dark: "#0D1320" },
        foreground: { dark: "#F8FAFC" },
      },
      surface: {
        translucency: { opacity: 0.66, blur: 28, saturation: 1.6, tintStrength: 0.14 },
        elevation: { model: "ambient-glow", intensity: 0.75, shadowTint: "brand" },
      },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "semibold" },
        input: { emphasis: "glass", shape: "pill" },
        card: { emphasis: "glass", radius: "lg" },
        badge: { emphasis: "soft", shape: "pill", textTransform: "uppercase" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "cash-app",
    name: "Cash App",
    subtitle: "Borderless OLED · Cash Green Pills · Extra-Large Card Radii",
    icon: "cash-stack",
    avatarName: "$jack",
    badgeLabel: "Instant Boost",
    primaryAction: "Pay $45",
    secondaryAction: "Request",
    inputPlaceholder: "Name, $Cashtag, phone, or email...",
    toggleLabel: "Round up card purchases to savings",
    progressValue: 93,
    alertTitle: "Direct Deposit Received",
    alertDescription: "$3,840.00 settled 2 days early with 4.5% APY savings boost active.",
    tabs: [
      {
        value: "money",
        label: "Money",
        summary: "Zero-border pure #000000 canvas, xl-radius tonal cards, and #00D632 bold pills.",
      },
      {
        value: "card",
        label: "Cash Card",
        summary: "Tabular financial figures, borderless soft StatCards, and tactile pill inputs.",
      },
    ],
    metrics: [
      { label: "Cash Balance", value: "$6,412", delta: "+$380" },
      { label: "Savings APY", value: "4.50%", delta: "Active" },
      { label: "Bitcoin", value: "$2,190", delta: "+4.8%" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "flat",
      palette: { brand: "#00D632", neutral: "#98989D" },
      typography: {
        fontFamily: { sans: ["Cash Market", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 14 },
      color: {
        scheme: "dark",
        preserveBrandSeed: true,
        canvas: { dark: "#000000" },
        surface: { dark: "#141416" },
        surfaceRecessed: { dark: "#1E1E22" },
        foreground: { dark: "#FFFFFF" },
      },
      surface: { border: { width: 0, style: "none" }, elevation: { model: "none", intensity: 0 } },
      typographyScale: { headingLetterSpacing: -0.025, tabularNumerals: true },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "bold" },
        input: { emphasis: "soft", shape: "pill" },
        card: { emphasis: "soft", radius: "xl" },
        badge: { emphasis: "solid", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "substack",
    name: "Substack",
    subtitle: "Independent Publishing · Substack Orange · Editorial Serif",
    icon: "substack",
    avatarName: "Chris Best",
    badgeLabel: "Bestseller",
    primaryAction: "Subscribe",
    secondaryAction: "Restack",
    inputPlaceholder: "Type your email to subscribe...",
    toggleLabel: "Send newsletter audio edition",
    progressValue: 69,
    alertTitle: "Issue #142 Delivered",
    alertDescription: "Sent to 48,200 subscribers with a 54% open rate in the first two hours.",
    tabs: [
      {
        value: "posts",
        label: "Posts",
        summary: "Clean white editorial publishing layout anchored by #FF6719 orange CTAs.",
      },
      {
        value: "notes",
        label: "Notes",
        summary: "Spectral serif long-form typography paired with crisp #E6E6E6 rules.",
      },
    ],
    metrics: [
      { label: "Subscribers", value: "48.2k", delta: "+640 wk" },
      { label: "Open Rate", value: "54.2%", delta: "+3.1%" },
      { label: "Paid Tier", value: "4,180", delta: "Annual" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "editorial",
      palette: { brand: "#FF6719", neutral: "#666666" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F7F7F7" },
        foreground: { light: "#181818" },
        border: { light: "#E6E6E6" },
      },
      typographyScale: {
        fontFamily: { serif: ["Spectral", "Georgia", "serif"] },
        roles: { body: "serif", heading: "serif", ui: "sans" },
        headingLetterSpacing: -0.015,
      },
      defaults: {
        button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold" },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "md" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "atlassian-jira",
    name: "Atlassian (Jira)",
    subtitle: "Compact Enterprise · Atlassian Blue · Uppercase Status Lozenges",
    icon: "kanban",
    avatarName: "Mike Cannon-Brookes",
    badgeLabel: "In Progress",
    primaryAction: "Create Issue",
    secondaryAction: "Complete Sprint",
    inputPlaceholder: "JQL: project = VLX AND sprint in openSprints()",
    toggleLabel: "Group board swimlanes by epic",
    progressValue: 64,
    alertTitle: "Sprint 28 Burn-Down Healthy",
    alertDescription: "34 of 52 story points completed with zero blocked P0 dependencies.",
    tabs: [
      {
        value: "board",
        label: "Board",
        summary:
          "Compact enterprise density with #0052CC blue, #F4F5F7 lanes, and #DFE1E6 borders.",
      },
      {
        value: "roadmap",
        label: "Timeline",
        summary: "Uppercase status lozenges (badge.textTransform) with sentence-case buttons.",
      },
    ],
    metrics: [
      { label: "Story Points", value: "34/52", delta: "65% done" },
      { label: "Cycle Time", value: "2.4d", delta: "-0.6d" },
      { label: "Blockers", value: "0", delta: "Clear" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "outlined",
      palette: { brand: "#0052CC", neutral: "#5E6C84" },
      typography: {
        fontFamily: { sans: ["Charlie Sans", "-apple-system", "Inter", "system-ui", "sans-serif"] },
        baseSize: 14,
      },
      geometry: { spacingUnit: 4, radiusBase: 4 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FFFFFF" },
        surface: { light: "#FFFFFF" },
        surfaceRecessed: { light: "#F4F5F7" },
        foreground: { light: "#172B4D" },
        border: { light: "#DFE1E6" },
        semantic: { success: "#00875A", warning: "#FFAB00", danger: "#DE350B" },
      },
      geometryScale: { density: "compact", controlHeightRatio: 0.92 },
      defaults: {
        button: {
          emphasis: "solid",
          shape: "rounded",
          fontWeight: "semibold",
          textTransform: "none",
        },
        input: { emphasis: "outline", shape: "rounded" },
        card: { emphasis: "outline", radius: "sm" },
        badge: { emphasis: "soft", shape: "rounded", textTransform: "uppercase" },
        tabs: { variant: "underline" },
        avatar: { shape: "circle" },
      },
    },
  },
  {
    id: "material-you-m3",
    name: "Material You (M3)",
    subtitle: "Borderless Tonal Containers · Dynamic Violet · Extra-Large Radii",
    icon: "palette",
    avatarName: "Matias Duarte",
    badgeLabel: "Dynamic Color",
    primaryAction: "Compose",
    secondaryAction: "Wallpaper",
    inputPlaceholder: "Search apps, contacts, and settings...",
    toggleLabel: "Extract palette from wallpaper seed",
    progressValue: 83,
    alertTitle: "Tonal Surface Elevation Active",
    alertDescription: "Container hierarchy derived smoothly from #6750A4 with zero strokes.",
    tabs: [
      {
        value: "tonal",
        label: "Tonal",
        summary: "Borderless #FEF7FF -> #F3EDF7 -> #E7E0EC tonal layering with xl card radii.",
      },
      {
        value: "shapes",
        label: "Shapes",
        summary:
          "Generous 14px base radius, pill buttons, soft containers, and expressive spacing.",
      },
    ],
    metrics: [
      { label: "Contrast Tier", value: "AAA", delta: "Tonal OK" },
      { label: "Card Radius", value: "xl", delta: "28px M3" },
      { label: "Seed Chroma", value: "1.0x", delta: "Dynamic" },
    ],
    config: {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      preset: "soft",
      palette: { brand: "#6750A4", neutral: "#79747E" },
      typography: {
        fontFamily: { sans: ["Roboto", "Inter", "system-ui", "sans-serif"] },
        baseSize: 15,
      },
      geometry: { spacingUnit: 4, radiusBase: 14 },
      color: {
        scheme: "light",
        preserveBrandSeed: true,
        canvas: { light: "#FEF7FF" },
        surface: { light: "#F3EDF7" },
        surfaceRecessed: { light: "#E7E0EC" },
        foreground: { light: "#1D1B20" },
      },
      surface: { border: { width: 0, style: "none" }, elevation: { model: "none", intensity: 0 } },
      defaults: {
        button: { emphasis: "solid", shape: "pill", fontWeight: "medium" },
        input: { emphasis: "soft", shape: "rounded" },
        card: { emphasis: "soft", radius: "xl" },
        badge: { emphasis: "soft", shape: "pill" },
        tabs: { variant: "pill" },
        avatar: { shape: "circle" },
      },
    },
  },
];

const ALL_BRAND_PROFILES: readonly BrandProfile[] = [
  ...BRAND_PROFILES,
  ...HOLDOUT_BRAND_PROFILES,
  ...cycleTwoBrandProfiles,
  ...cycleThreeBrandProfiles,
];

const BROKEN_STYLE_PATTERN = /\b(?:NaN|undefined|null)\b|\[object\s/i;

type CycleFilter = "all" | "cycle-0" | "cycle-1" | "cycle-2" | "cycle-3";

interface BrandCycleGroup {
  readonly id: Exclude<CycleFilter, "all">;
  readonly label: string;
  readonly shortLabel: string;
  readonly profiles: readonly BrandProfile[];
}

const BRAND_CYCLE_GROUPS: readonly BrandCycleGroup[] = [
  {
    id: "cycle-0",
    label: "Cycle 0 · Original 16 Benchmark Brands (#1–#16)",
    shortLabel: "Cycle 0 (16)",
    profiles: BRAND_PROFILES,
  },
  {
    id: "cycle-1",
    label: "Cycle 1 · Holdout 20 Generalization Brands (#17–#36)",
    shortLabel: "Cycle 1 (20)",
    profiles: HOLDOUT_BRAND_PROFILES,
  },
  {
    id: "cycle-2",
    label: "Cycle 2 · Expanded 20 Real-World Brands (#37–#56)",
    shortLabel: "Cycle 2 (20)",
    profiles: cycleTwoBrandProfiles,
  },
  {
    id: "cycle-3",
    label: "Cycle 3 · Zero-Change Convergence 20 Brands (#57–#76)",
    shortLabel: "Cycle 3 (20)",
    profiles: cycleThreeBrandProfiles,
  },
];

function BrandMiniAppCard({ brand }: { readonly brand: BrandProfile }): ReactElement {
  const [inputValue, setInputValue] = useState("");
  const [toggleChecked, setToggleChecked] = useState(true);
  const [checkboxChecked, setCheckboxChecked] = useState(true);
  const [showJson, setShowJson] = useState(false);

  const isDark = brand.config.color?.scheme === "dark";
  const stageBackdrop =
    brand.usesAmbientBackdrop === true
      ? { backgroundImage: isDark ? ambientMeshBackground.dark : ambientMeshBackground.light }
      : { backgroundColor: "var(--vx-canvas)" };
  const leadMetric = brand.metrics[0];

  return (
    <VolouxProvider config={brand.config}>
      <section
        aria-label={`${brand.name} brand showcase`}
        data-brand-showcase={brand.id}
        style={{
          ...stageBackdrop,
          color: "var(--vx-fg)",
          padding: 18,
          borderRadius: 16,
          border: "1px solid var(--vx-border-subtle)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          boxSizing: "border-box",
        }}
      >
        <Card
          header={
            <Stack direction="horizontal" justify="between" align="center" gap="3" wrap>
              <Stack direction="horizontal" align="center" gap="3">
                <Avatar name={brand.avatarName} size="md" />
                <Stack gap="1">
                  <Stack direction="horizontal" align="center" gap="2">
                    <Icon name={brand.icon} size="md" tone="brand" />
                    <Heading level={4}>{brand.name}</Heading>
                  </Stack>
                  <Text size="xs" muted>
                    {brand.subtitle}
                  </Text>
                </Stack>
              </Stack>
              <Badge label={brand.badgeLabel} tone="brand" />
            </Stack>
          }
          footer={
            <Stack direction="horizontal" justify="between" align="center" gap="2" wrap>
              <Text size="xs" muted>
                Preset: {brand.config.preset} · Scheme: {brand.config.color?.scheme ?? "system"}
              </Text>
              <Button
                emphasis="ghost"
                size="sm"
                leadingIcon={<Icon name="code-slash" size="sm" />}
                onPress={() => {
                  setShowJson((prev) => !prev);
                }}
              >
                {showJson ? "Hide Pure JSON Config" : "View Pure JSON Config"}
              </Button>
            </Stack>
          }
        >
          <Stack gap="4">
            {leadMetric !== undefined ? (
              <StatCard
                label={leadMetric.label}
                value={leadMetric.value}
                delta={leadMetric.delta}
                deltaTone="success"
              />
            ) : undefined}

            <Tabs
              ariaLabel={`${brand.name} sections`}
              items={brand.tabs.map((entry) => ({
                value: entry.value,
                label: entry.label,
                content: (
                  <Text size="sm" muted>
                    {entry.summary}
                  </Text>
                ),
              }))}
            />

            <TextField
              ariaLabel={`${brand.name} quick input`}
              placeholder={brand.inputPlaceholder}
              value={inputValue}
              onChange={setInputValue}
            />

            <Stack direction="horizontal" justify="between" align="center" gap="3" wrap>
              <Switch
                label={brand.toggleLabel}
                checked={toggleChecked}
                onCheckedChange={setToggleChecked}
              />
              <Checkbox
                label={brand.checkboxLabel ?? "Sync alerts"}
                checked={checkboxChecked}
                onCheckedChange={setCheckboxChecked}
              />
            </Stack>

            <Stack direction="horizontal" gap="3" wrap>
              <Button>{brand.primaryAction}</Button>
              <Button emphasis="outline">{brand.secondaryAction}</Button>
            </Stack>
          </Stack>
        </Card>

        {showJson ? (
          <CodeBlock code={JSON.stringify(brand.config, undefined, 2)} language="json" />
        ) : undefined}
      </section>
    </VolouxProvider>
  );
}

function AllSixteenBrandsView(): ReactElement {
  return (
    <Stack gap="6">
      <Surface padding="5" tier="raised">
        <Stack gap="2">
          <Heading level={2}>16-Brand Pure VolouxConfig Fidelity Benchmark</Heading>
          <Text muted>
            Every brand showcase below renders identical Voloux primitives wrapped strictly in a
            pure voloux.config.json provider with zero custom CSS overrides on any component.
          </Text>
        </Stack>
      </Surface>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
          gap: 20,
        }}
      >
        {BRAND_PROFILES.map((brand) => (
          <BrandMiniAppCard key={brand.id} brand={brand} />
        ))}
      </div>
    </Stack>
  );
}

function HoldoutTwentyBrandsView(): ReactElement {
  return (
    <Stack gap="6">
      <Surface padding="5" tier="raised">
        <Stack gap="2">
          <Heading level={2}>20-Brand Unseen Holdout Generalization Benchmark</Heading>
          <Text muted>
            Twenty previously unseen real-world brands rendered with identical Voloux primitives
            driven strictly by pure voloux.config.json configurations, exercising per-component card
            radii (defaults.card.radius), independent badge transforms
            (defaults.badge.textTransform), and borderless tonal surfaces.
          </Text>
        </Stack>
      </Surface>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
          gap: 20,
        }}
      >
        {HOLDOUT_BRAND_PROFILES.map((brand) => (
          <BrandMiniAppCard key={brand.id} brand={brand} />
        ))}
      </div>
    </Stack>
  );
}

function CycleTwoTwentyBrandsView(): ReactElement {
  return (
    <Stack gap="6">
      <Surface padding="5" tier="raised">
        <Stack gap="2">
          <Heading level={2}>Cycle 2 · 20-Brand Expanded Fidelity Benchmark (#37–#56)</Heading>
          <Text muted>
            Twenty diverse real-world brands spanning social, fintech, developer observability,
            editorial news, retail, industrial hardware, and gaming—exercising exact brand step9 on
            Button/Switch/Checkbox, accessible step11 active Tabs, custom foregroundMuted ink,
            borderless TextField defaults, Switch shape (pill/rounded/sharp), and radiusMultiplier
            scaling.
          </Text>
        </Stack>
      </Surface>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
          gap: 20,
        }}
      >
        {cycleTwoBrandProfiles.map((brand) => (
          <BrandMiniAppCard key={brand.id} brand={brand} />
        ))}
      </div>
    </Stack>
  );
}

function CycleThreeConvergenceTwentyBrandsView(): ReactElement {
  return (
    <Stack gap="6">
      <Surface padding="5" tier="raised">
        <Stack gap="2">
          <Heading level={2}>
            Cycle 3 · 20-Brand Zero-Change Convergence Benchmark (#57–#76)
          </Heading>
          <Text muted>
            Twenty completely unseen brands rendered with zero engine modifications—validating full
            expressive convergence across travel, crowdfunding, privacy, global FX, minimalist
            beauty, automotive, cinema, creative studios, security vaults, POS commerce, and bento
            web builders strictly via pure voloux.config.json.
          </Text>
        </Stack>
      </Surface>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(460px, 1fr))",
          gap: 20,
        }}
      >
        {cycleThreeBrandProfiles.map((brand) => (
          <BrandMiniAppCard key={brand.id} brand={brand} />
        ))}
      </div>
    </Stack>
  );
}

function SingleBrandInspectorView(): ReactElement {
  const [selectedId, setSelectedId] = useState<string>(
    ALL_BRAND_PROFILES[0]?.id ?? "apple-macos-tahoe",
  );
  const [activeCycle, setActiveCycle] = useState<CycleFilter>("all");
  const [brandSearch, setBrandSearch] = useState("");
  const [query, setQuery] = useState("");
  const [autoSync, setAutoSync] = useState(true);
  const [verifyAlerts, setVerifyAlerts] = useState(true);
  const [actionCount, setActionCount] = useState(0);

  const selectedBrand =
    ALL_BRAND_PROFILES.find((item) => item.id === selectedId) ?? ALL_BRAND_PROFILES[0];

  if (selectedBrand === undefined) {
    return <Text>No brand profiles configured.</Text>;
  }

  const isDark = selectedBrand.config.color?.scheme === "dark";
  const stageBackdrop =
    selectedBrand.usesAmbientBackdrop === true
      ? { backgroundImage: isDark ? ambientMeshBackground.dark : ambientMeshBackground.light }
      : { backgroundColor: "var(--vx-canvas)" };

  const normalizedSearch = brandSearch.trim().toLowerCase();
  const visibleGroups = BRAND_CYCLE_GROUPS.filter(
    (group) => activeCycle === "all" || group.id === activeCycle,
  )
    .map((group) => ({
      ...group,
      profiles:
        normalizedSearch.length === 0
          ? group.profiles
          : group.profiles.filter(
              (brand) =>
                brand.name.toLowerCase().includes(normalizedSearch) ||
                brand.id.toLowerCase().includes(normalizedSearch) ||
                brand.subtitle.toLowerCase().includes(normalizedSearch) ||
                brand.config.preset.toLowerCase().includes(normalizedSearch),
            ),
    }))
    .filter((group) => group.profiles.length > 0);

  const renderBrandButtons = (profiles: readonly BrandProfile[]): ReactElement => (
    <Stack direction="horizontal" gap="2" wrap>
      {profiles.map((brand) => {
        const isSelected = brand.id === selectedBrand.id;
        return (
          <Button
            key={brand.id}
            emphasis={isSelected ? "solid" : "outline"}
            size="sm"
            tone={isSelected ? "brand" : "neutral"}
            ariaPressed={isSelected}
            testId={`inspector-brand-${brand.id}`}
            leadingIcon={<Icon name={brand.icon} size="sm" />}
            onPress={() => {
              setSelectedId(brand.id);
              setQuery("");
              setActionCount(0);
            }}
          >
            {brand.name}
          </Button>
        );
      })}
    </Stack>
  );

  return (
    <Stack gap="5">
      <Surface padding="4" tier="raised">
        <Stack gap="4">
          <Stack direction="horizontal" justify="between" align="center" gap="3" wrap>
            <Stack gap="1">
              <Heading level={3}>Single Brand Inspector</Heading>
              <Text size="sm" muted>
                Select any of the 76 audited brands across Cycles 0, 1, 2, and 3 to inspect its full
                interactive dashboard and pure voloux.config.json side by side.
              </Text>
            </Stack>
            <Badge label="76 Pure JSON Brands" tone="brand" />
          </Stack>

          <Stack direction="horizontal" justify="between" align="center" gap="3" wrap>
            <Stack direction="horizontal" gap="2" wrap>
              <Button
                emphasis={activeCycle === "all" ? "solid" : "outline"}
                size="sm"
                tone={activeCycle === "all" ? "brand" : "neutral"}
                ariaPressed={activeCycle === "all"}
                onPress={() => {
                  setActiveCycle("all");
                }}
              >
                All (76)
              </Button>
              {BRAND_CYCLE_GROUPS.map((group) => (
                <Button
                  key={group.id}
                  emphasis={activeCycle === group.id ? "solid" : "outline"}
                  size="sm"
                  tone={activeCycle === group.id ? "brand" : "neutral"}
                  ariaPressed={activeCycle === group.id}
                  onPress={() => {
                    setActiveCycle(group.id);
                  }}
                >
                  {group.shortLabel}
                </Button>
              ))}
            </Stack>

            <div style={{ minWidth: 240, flex: "0 1 320px" }}>
              <TextField
                ariaLabel="Filter 76 brands by name or preset"
                placeholder="Filter 76 brands (e.g. YouTube, Framer, editorial)..."
                value={brandSearch}
                onChange={setBrandSearch}
              />
            </div>
          </Stack>

          {visibleGroups.length === 0 ? (
            <Text size="sm" muted>
              No brands match &ldquo;{brandSearch}&rdquo;. Clear the filter to browse all 76 brands.
            </Text>
          ) : (
            <Stack gap="3">
              {visibleGroups.map((group, index) => (
                <Stack key={group.id} gap="2">
                  {index > 0 ? <Divider /> : undefined}
                  <Text size="xs" muted>
                    {group.label}
                  </Text>
                  {renderBrandButtons(group.profiles)}
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>
      </Surface>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.35fr) minmax(320px, 0.9fr)",
          gap: 20,
          alignItems: "start",
        }}
      >
        <VolouxProvider config={selectedBrand.config}>
          <section
            aria-label={`${selectedBrand.name} live dashboard preview`}
            data-inspector-preview={selectedBrand.id}
            style={{
              ...stageBackdrop,
              color: "var(--vx-fg)",
              padding: 24,
              borderRadius: 16,
              border: "1px solid var(--vx-border-subtle)",
              boxSizing: "border-box",
            }}
          >
            <Stack gap="5">
              <Card
                header={
                  <Stack direction="horizontal" justify="between" align="center" gap="3" wrap>
                    <Stack direction="horizontal" align="center" gap="3">
                      <Avatar name={selectedBrand.avatarName} size="lg" />
                      <Stack gap="1">
                        <Stack direction="horizontal" align="center" gap="2">
                          <Icon name={selectedBrand.icon} size="lg" tone="brand" />
                          <Heading level={2}>{selectedBrand.name}</Heading>
                        </Stack>
                        <Text size="sm" muted>
                          {selectedBrand.subtitle}
                        </Text>
                      </Stack>
                    </Stack>
                    <Badge label={selectedBrand.badgeLabel} tone="brand" />
                  </Stack>
                }
              >
                <Stack gap="4">
                  <Alert
                    title={selectedBrand.alertTitle}
                    description={selectedBrand.alertDescription}
                  />

                  <Grid minColumnWidth={160} gap="3">
                    {selectedBrand.metrics.map((metric) => (
                      <StatCard
                        key={metric.label}
                        label={metric.label}
                        value={metric.value}
                        delta={metric.delta}
                        deltaTone="success"
                      />
                    ))}
                  </Grid>

                  <Divider />

                  <Tabs
                    key={selectedBrand.id}
                    ariaLabel={`${selectedBrand.name} inspector tabs`}
                    items={selectedBrand.tabs.map((entry) => ({
                      value: entry.value,
                      label: entry.label,
                      content: <Text size="sm">{entry.summary}</Text>,
                    }))}
                  />

                  <TextField
                    ariaLabel={`${selectedBrand.name} command input`}
                    placeholder={selectedBrand.inputPlaceholder}
                    value={query}
                    onChange={setQuery}
                  />

                  <Stack direction="horizontal" justify="between" align="center" gap="3" wrap>
                    <Switch
                      label={selectedBrand.toggleLabel}
                      checked={autoSync}
                      onCheckedChange={setAutoSync}
                    />
                    <Checkbox
                      label={selectedBrand.checkboxLabel ?? "Enable workspace alerts"}
                      checked={verifyAlerts}
                      onCheckedChange={setVerifyAlerts}
                    />
                  </Stack>

                  <ProgressBar
                    value={autoSync ? selectedBrand.progressValue : 35}
                    ariaLabel={`${selectedBrand.name} activity progress`}
                  />

                  <Stack direction="horizontal" align="center" gap="3" wrap>
                    <Button
                      onPress={() => {
                        setActionCount((prev) => prev + 1);
                      }}
                    >
                      {actionCount > 0
                        ? `${selectedBrand.primaryAction} (${actionCount})`
                        : selectedBrand.primaryAction}
                    </Button>
                    <Button emphasis="outline">{selectedBrand.secondaryAction}</Button>
                    <Button emphasis="ghost" leadingIcon={<Icon name="gear" size="sm" />}>
                      Preferences
                    </Button>
                  </Stack>
                </Stack>
              </Card>
            </Stack>
          </section>
        </VolouxProvider>

        <Card header={`${selectedBrand.name} — voloux.config.json`}>
          <CodeBlock code={JSON.stringify(selectedBrand.config, undefined, 2)} language="json" />
        </Card>
      </div>
    </Stack>
  );
}

async function assertBrandShowcasesClean(
  canvasElement: HTMLElement,
  profiles: readonly BrandProfile[],
): Promise<void> {
  const showcases = canvasElement.querySelectorAll<HTMLElement>("[data-brand-showcase]");
  await expect(showcases.length).toBe(profiles.length);

  const invalidBrands = profiles
    .filter((brand) => !validateConfig(brand.config).ok)
    .map((brand) => brand.name);
  await expect(invalidBrands).toEqual([]);

  const brokenStyleEntries: string[] = [];
  const missingControls: string[] = [];
  for (const showcase of showcases) {
    const brandId = showcase.dataset.brandShowcase ?? "unknown";
    const styledElements = [showcase, ...showcase.querySelectorAll("[style]")];
    for (const element of styledElements) {
      const styleValue = element.getAttribute("style");
      if (styleValue !== null && BROKEN_STYLE_PATTERN.test(styleValue)) {
        brokenStyleEntries.push(`${brandId}: ${styleValue}`);
      }
    }

    if (showcase.querySelector('[role="switch"][aria-checked="true"]') === null) {
      missingControls.push(`${brandId}: switch`);
    }
    if (showcase.querySelector('[role="checkbox"][aria-checked="true"]') === null) {
      missingControls.push(`${brandId}: checkbox`);
    }
    if (showcase.querySelector('[role="tab"][aria-selected="true"]') === null) {
      missingControls.push(`${brandId}: active-tab`);
    }
    if (showcase.querySelector("input") === null) {
      missingControls.push(`${brandId}: input`);
    }
  }

  await expect(missingControls).toEqual([]);
  await expect(brokenStyleEntries).toEqual([]);
}

const meta = {
  title: "Design Labs/Brand Fidelity Benchmark",
  component: AllSixteenBrandsView,
  parameters: {
    volouxFullWidth: true,
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Demonstrates 76 iconic software brands across Cycles 0, 1, 2, and 3 (16 original benchmark brands, 20 unseen holdout brands, 20 expanded Cycle 2 brands, and 20 zero-change Cycle 3 convergence brands) rendered using identical Voloux components driven solely by pure voloux.config.json configurations with zero custom component CSS overrides.",
      },
    },
  },
} satisfies Meta<typeof AllSixteenBrandsView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AllSixteenBrands: Story = {
  render: () => <AllSixteenBrandsView />,
  play: async ({ canvasElement }) => {
    await assertBrandShowcasesClean(canvasElement, BRAND_PROFILES);
  },
};

export const HoldoutTwentyBrands: Story = {
  render: () => <HoldoutTwentyBrandsView />,
  play: async ({ canvasElement }) => {
    await assertBrandShowcasesClean(canvasElement, HOLDOUT_BRAND_PROFILES);
  },
};

export const CycleTwoTwentyBrands: Story = {
  render: () => <CycleTwoTwentyBrandsView />,
  play: async ({ canvasElement }) => {
    await assertBrandShowcasesClean(canvasElement, cycleTwoBrandProfiles);
  },
};

export const CycleThreeConvergenceTwentyBrands: Story = {
  render: () => <CycleThreeConvergenceTwentyBrandsView />,
  play: async ({ canvasElement }) => {
    await assertBrandShowcasesClean(canvasElement, cycleThreeBrandProfiles);
  },
};

export const SingleBrandInspector: Story = {
  render: () => <SingleBrandInspectorView />,
  play: async ({ canvasElement }) => {
    const brandButtons = canvasElement.querySelectorAll('[data-testid^="inspector-brand-"]');
    await expect(brandButtons.length).toBe(76);

    const preview = canvasElement.querySelector("[data-inspector-preview]");
    await expect(preview).not.toBeNull();

    const invalidBrands = ALL_BRAND_PROFILES.filter(
      (brand) => !validateConfig(brand.config).ok,
    ).map((brand) => brand.name);
    await expect(invalidBrands).toEqual([]);
  },
};
