# `PricingTable`

`PricingTable` renders a multi-tier subscription comparison grid with monthly/annual billing toggle, animated rolling price morphs, localized currency formatting, 3D tilt and hover sheen on recommended tiers, and feature checklists. Exported from `@voloux/ui` and `@voloux/ui/surfaces`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { PricingTable } from "@voloux/ui/surfaces";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <PricingTable tiers={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                                                                  | Default           | Description                                                              |
| ---------------------- | --------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `tiers`                | `readonly PricingTier[]`                                              | Required          | Configures tiers behavior                                                |
| `billingCycle`         | `PricingBillingCycle`                                                 | `undefined`       | Configures billing cycle behavior                                        |
| `defaultBillingCycle`  | `PricingBillingCycle`                                                 | `undefined`       | Initial uncontrolled billing cycle                                       |
| `currency`             | `string`                                                              | `"USD"`           | Configures currency behavior                                             |
| `locale`               | `string`                                                              | `"en-US"`         | BCP 47 locale tag overriding the active i18n provider locale             |
| `annualSavingsLabel`   | `string`                                                              | `undefined`       | Configures annual savings label behavior                                 |
| `onBillingCycleChange` | `((cycle: PricingBillingCycle) => void)`                              | `undefined`       | Callback invoked on billing cycle change                                 |
| `onSelectTier`         | `\| ((tier: PricingTier, billingCycle: PricingBillingCycle) => void)` | `undefined`       | Callback invoked on select tier                                          |
| `id`                   | `string`                                                              | `undefined`       | Explicit element identifier used for label association and DOM targeting |
| `ariaLabel`            | `string`                                                              | `"Pricing tiers"` | Accessible label exposed to assistive technologies                       |
| `testId`               | `string`                                                              | `undefined`       | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`                                                      | `undefined`       | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/pricing-table/types/pricing_table_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PricingTableModel`, `PricingTierCardModel`, behavior in `PricingTableController`, `PricingTierCardController`, and style resolution in `PricingTableStyleResolver`, `PricingTierCardStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.hover`, `config.interaction.press`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="radio"`, `role="radiogroup"`, `role="region"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
