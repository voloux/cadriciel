"use client";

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
import { useMvcController } from "@voloux/ui/core";

import { SiteFormsSettingsSectionController } from "../controllers/site_forms_settings_section_controller.ts";

import type { ReactElement } from "react";

import type { SiteFormsSettingsSectionProps } from "../types/site_forms_settings_section_props.ts";
import type { SiteFormsSettingsSectionState } from "../types/site_forms_settings_section_state.ts";

export function SiteFormsSettingsSection({
  onNotify,
}: SiteFormsSettingsSectionProps): ReactElement {
  const [state, controller] = useMvcController<
    SiteFormsSettingsSectionState,
    SiteFormsSettingsSectionController
  >(() => new SiteFormsSettingsSectionController());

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
              value={state.settingFilter}
              onChange={(value) => {
                controller.setSettingFilter(value);
              }}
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
                    controller.discardProfile(onNotify);
                  }}
                >
                  Discard
                </Button>
                <Button
                  onPress={() => {
                    controller.saveProfile(onNotify);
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
                  value={state.workspaceName}
                  onChange={(value) => {
                    controller.setWorkspaceName(value);
                  }}
                />
              </FormField>

              <FormField label="Team Summary">
                <TextArea
                  ariaLabel="Team Summary"
                  value={state.bio}
                  onChange={(value) => {
                    controller.setBio(value);
                  }}
                />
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
                  value={state.billingMode}
                  onChange={(value) => {
                    controller.setBillingMode(value);
                  }}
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
                  checked={state.autoDeploy}
                  onCheckedChange={(value) => {
                    controller.setAutoDeploy(value);
                  }}
                />
                <Switch
                  label="Require hardware security key for token exports"
                  checked={state.strictSso}
                  onCheckedChange={(value) => {
                    controller.setStrictSso(value);
                  }}
                />
                <Checkbox
                  label="I accept the Enterprise SLA & Data Processing Addendum"
                  checked={state.termsAccepted}
                  onCheckedChange={(value) => {
                    controller.setTermsAccepted(value);
                  }}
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
                    value={state.cadence}
                    onChange={(value) => {
                      controller.setCadence(value);
                    }}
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
                  API Burst Limit ({state.rateLimit}%)
                </Text>
                <Slider
                  ariaLabel="API burst limit percentage"
                  value={state.rateLimit}
                  onChange={(value) => {
                    controller.setRateLimit(value);
                  }}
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
              <RichTextEditor
                defaultValue={
                  "## Northstar 3.4 Release\n\nShips **full OKLCH configuration**, *live Markdown formatting*, and `zero` third-party editor dependencies.\n\n- [x] Verified web, Electron, and native parity\n- [ ] Review release notes on [Voloux Docs](https://voloux.dev)"
                }
                showCount
              />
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
                  controller.confirmRotateKeys(onNotify);
                }}
              >
                {state.rotatedKeys ? "Keys Rotated" : "Hold to Rotate Signing Keys"}
              </HoldToConfirmButton>
            </Stack>
          </Card>
        </Grid>
      </Stack>
    </section>
  );
}
