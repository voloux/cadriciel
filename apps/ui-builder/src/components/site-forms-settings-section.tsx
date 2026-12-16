"use client";

import { useState } from "react";

import {
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  ColorPicker,
  Combobox,
  CurrencyInput,
  FileUpload,
  FormField,
  Grid,
  Heading,
  HoldToConfirmButton,
  MarkdownInput,
  MultiSelect,
  NumberInput,
  OtpInput,
  PasswordInput,
  PhoneInput,
  PinPad,
  RadioGroup,
  RangeSlider,
  RichTextEditor,
  SearchInput,
  SegmentedControl,
  Select,
  SignaturePad,
  Slider,
  Stack,
  Switch,
  TagInput,
  Text,
  TextArea,
  TextField,
} from "@voloux/ui";

import type { ReactElement } from "react";

import type { SiteFormsSettingsSectionProps } from "../types/site-forms-settings-section-props";

export function SiteFormsSettingsSection({
  onNotify,
}: SiteFormsSettingsSectionProps): ReactElement {
  const [workspaceName, setWorkspaceName] = useState("Northstar Labs");
  const [bio, setBio] = useState(
    "Design systems & product infrastructure team shipping unified web and mobile apps.",
  );
  const [settingFilter, setSettingFilter] = useState("");
  const [cadence, setCadence] = useState("weekly");
  const [autoDeploy, setAutoDeploy] = useState(true);
  const [strictSso, setStrictSso] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [rateLimit, setRateLimit] = useState(65);
  const [billingMode, setBillingMode] = useState("annual");
  const [rotatedKeys, setRotatedKeys] = useState(false);

  return (
    <section id="forms" aria-label="Account settings, forms, and security">
      <Stack gap="4">
        <Stack direction="horizontal" align="center" justify="between" wrap gap="3">
          <Stack gap="1">
            <Heading level={2}>Workspace Settings, Forms & Security</Heading>
            <Text size="sm" muted>
              Complete form controls, selection inputs, rich text authoring, verification pads, and
              destructive hold-to-confirm actions.
            </Text>
          </Stack>
          <div style={{ width: 240 }}>
            <SearchInput
              ariaLabel="Search settings fields"
              placeholder="Filter preferences..."
              value={settingFilter}
              onChange={setSettingFilter}
            />
          </div>
        </Stack>

        <Grid minColumnWidth={320} gap="4">
          <Card
            header="Organization Profile & Quotas"
            footer={
              <Stack direction="horizontal" justify="end" gap="2">
                <Button
                  emphasis="outline"
                  onPress={() => {
                    setWorkspaceName("Northstar Labs");
                    onNotify("Form Reset", "Restored organization defaults.", "info");
                  }}
                >
                  Discard
                </Button>
                <Button
                  onPress={() => {
                    onNotify("Profile Saved", `Updated ${workspaceName} settings.`, "success");
                  }}
                >
                  Save Profile
                </Button>
              </Stack>
            }
          >
            <Stack gap="4">
              <FormField label="Workspace Name" hint="Displayed in headers and email digests">
                <TextField
                  ariaLabel="Workspace Name"
                  value={workspaceName}
                  onChange={setWorkspaceName}
                />
              </FormField>

              <FormField label="Team Summary">
                <TextArea ariaLabel="Team Summary" value={bio} onChange={setBio} />
              </FormField>

              <Grid minColumnWidth={160} gap="3">
                <FormField label="Support Phone">
                  <PhoneInput ariaLabel="Support Phone" defaultValue="4155550192" />
                </FormField>
                <FormField label="Monthly Budget Cap">
                  <CurrencyInput
                    ariaLabel="Monthly Budget Cap"
                    minorUnits={249_900}
                    currency="USD"
                  />
                </FormField>
              </Grid>

              <Grid minColumnWidth={160} gap="3">
                <FormField label="Licensed Seats">
                  <NumberInput ariaLabel="Licensed Seats" defaultValue={48} />
                </FormField>
                <FormField label="Primary Region">
                  <Select
                    ariaLabel="Primary Region"
                    options={[
                      { value: "us-east", label: "US East (Virginia)" },
                      { value: "eu-central", label: "EU Central (Frankfurt)" },
                      { value: "ap-east", label: "Asia Pacific (Tokyo)" },
                    ]}
                  />
                </FormField>
              </Grid>

              <FormField label="Enabled Modules">
                <MultiSelect
                  options={[
                    { value: "analytics", label: "Realtime Analytics" },
                    { value: "tokens", label: "Design Token CI" },
                    { value: "copilot", label: "AI Review Copilot" },
                    { value: "audit", label: "SOC 2 Audit Stream" },
                  ]}
                />
              </FormField>

              <FormField label="Primary Framework Integration">
                <Combobox
                  options={[
                    { value: "nextjs", label: "Next.js App Router" },
                    { value: "expo", label: "Expo / React Native" },
                    { value: "vite", label: "Vite + React" },
                    { value: "remix", label: "React Router v7" },
                  ]}
                />
              </FormField>

              <FormField label="Workspace Tags">
                <TagInput defaultTags={["design-system", "oklch", "enterprise"]} />
              </FormField>
            </Stack>
          </Card>

          <Card header="Preferences, Sliders & Brand Uploads">
            <Stack gap="4">
              <Stack gap="2">
                <Text size="xs" weight="semibold" muted>
                  Billing Cycle Preference
                </Text>
                <SegmentedControl
                  ariaLabel="Billing cycle preference"
                  value={billingMode}
                  onChange={setBillingMode}
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "quarterly", label: "Quarterly" },
                    { value: "annual", label: "Annual (Save 20%)" },
                  ]}
                />
              </Stack>

              <Stack gap="2">
                <Switch
                  label="Automatic canary promotion on green contrast audit"
                  checked={autoDeploy}
                  onCheckedChange={setAutoDeploy}
                />
                <Switch
                  label="Require hardware security key for token exports"
                  checked={strictSso}
                  onCheckedChange={setStrictSso}
                />
                <Checkbox
                  label="I accept the Enterprise SLA & Data Processing Addendum"
                  checked={termsAccepted}
                  onCheckedChange={setTermsAccepted}
                />
              </Stack>

              <Grid minColumnWidth={160} gap="4">
                <Stack gap="2">
                  <Text size="xs" weight="semibold" muted>
                    Notification Channels
                  </Text>
                  <CheckboxGroup
                    options={[
                      { value: "email", label: "Email Digest" },
                      { value: "slack", label: "Slack Alerts" },
                      { value: "webhook", label: "Webhook Events" },
                    ]}
                  />
                </Stack>
                <Stack gap="2">
                  <Text size="xs" weight="semibold" muted>
                    Snapshot Cadence
                  </Text>
                  <RadioGroup
                    value={cadence}
                    onChange={setCadence}
                    options={[
                      { value: "hourly", label: "Hourly" },
                      { value: "daily", label: "Daily" },
                      { value: "weekly", label: "Weekly" },
                    ]}
                  />
                </Stack>
              </Grid>

              <Stack gap="2">
                <Text size="xs" weight="semibold" muted>
                  API Burst Limit ({rateLimit}%)
                </Text>
                <Slider
                  ariaLabel="API burst limit percentage"
                  value={rateLimit}
                  onChange={setRateLimit}
                />
              </Stack>

              <Stack gap="2">
                <Text size="xs" weight="semibold" muted>
                  Alert Latency Threshold Band (ms)
                </Text>
                <RangeSlider defaultValue={[20, 75]} />
              </Stack>

              <Stack gap="2">
                <Text size="xs" weight="semibold" muted>
                  Workspace Badge Swatch
                </Text>
                <ColorPicker defaultValue="#2563EB" />
              </Stack>

              <Stack gap="2">
                <Text size="xs" weight="semibold" muted>
                  Brand Certificates & Assets
                </Text>
                <FileUpload
                  files={[
                    {
                      id: "up-1",
                      name: "northstar-tokens.json",
                      size: 18_420,
                      type: "application/json",
                      progress: 100,
                      status: "complete",
                    },
                    {
                      id: "up-2",
                      name: "brand-guidelines.pdf",
                      size: 1_420_000,
                      type: "application/pdf",
                      progress: 72,
                      status: "uploading",
                    },
                  ]}
                />
              </Stack>
            </Stack>
          </Card>
        </Grid>

        <Grid minColumnWidth={300} gap="4">
          <Card header="Release Announcement Editor">
            <Stack gap="4">
              <RichTextEditor defaultValue="Northstar 3.4 ships full OKLCH configuration control across every web and native component." />
              <MarkdownInput defaultValue="## Release Notes&#10;- Added lossless JSON config export&#10;- Verified 126/126 component coverage" />
            </Stack>
          </Card>

          <Card header="Security Verification & Sign-Off">
            <Stack gap="4">
              <FormField label="Rotate Service Password">
                <PasswordInput
                  ariaLabel="Rotate Service Password"
                  placeholder="Enter new passphrase"
                />
              </FormField>

              <Stack gap="1">
                <Text size="xs" weight="semibold" muted>
                  6-Digit Authenticator Code (OTP)
                </Text>
                <OtpInput length={6} />
              </Stack>

              <Stack gap="1">
                <Text size="xs" weight="semibold" muted>
                  Quick-Lock Workstation PIN
                </Text>
                <PinPad length={4} />
              </Stack>

              <Stack gap="1">
                <Text size="xs" weight="semibold" muted>
                  Executive Approval Signature
                </Text>
                <SignaturePad />
              </Stack>

              <HoldToConfirmButton
                tone="danger"
                onConfirm={() => {
                  setRotatedKeys(true);
                  onNotify(
                    "API Keys Rotated",
                    "All signing keys have been rotated and propagated.",
                    "warning",
                  );
                }}
              >
                {rotatedKeys ? "Keys Rotated" : "Hold to Rotate Signing Keys"}
              </HoldToConfirmButton>
            </Stack>
          </Card>
        </Grid>
      </Stack>
    </section>
  );
}
