# `@voloux/ui` Domains Subsystem

Exposes twelve tree-shakeable domain barrels (`actions`, `collections`, `feedback`, `forms`, `layout`, `media`, `navigation`, `overlays`, `selection`, `surfaces`, `temporal`, and `typography`) covering all 126 components. Entrypoint: `@voloux/ui/<domain>`.

## Usage

```tsx
import { Button } from "@voloux/ui/actions";
import { DataTable } from "@voloux/ui/collections";
```

## Exports and Scope

| Item                     | Role                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui/actions`     | Action buttons, groups, links, copy, hold-to-confirm, and floating action controls                                                                 |
| `@voloux/ui/collections` | Accordions, cards, carousels, data tables, filter bars, kanban boards, lists, timelines, and tree views                                            |
| `@voloux/ui/feedback`    | Alerts, badges, banners, chips, coachmarks, empty states, progress indicators, skeletons, spinners, and toasts                                     |
| `@voloux/ui/forms`       | Form fields, text inputs, password, phone, currency, number, OTP, pin pad, markdown, rich text, search, signature, and tag inputs                  |
| `@voloux/ui/layout`      | Aspect ratio, containers, dividers, grids, masonry, scroll areas, split panes, stacks, sticky headers, and surfaces                                |
| `@voloux/ui/media`       | Audio and video players, avatars, charts, images, image cropper, map surfaces, and QR codes                                                        |
| `@voloux/ui/navigation`  | App bars, tab bars, breadcrumbs, command palette, navigation rails, pagination, sidebars, skip links, steppers, and tabs                           |
| `@voloux/ui/overlays`    | Action sheets, alert dialogs, bottom sheets, context menus, drawers, dropdown menus, hover cards, lightboxes, modals, popovers, and tooltips       |
| `@voloux/ui/selection`   | Checkboxes, color pickers, comboboxes, file uploads, multi-selects, radios, sliders, ratings, reactions, segmented controls, selects, and switches |
| `@voloux/ui/surfaces`    | Chat composers, chat threads, comment threads, diff viewers, notification centers, pricing tables, and streaming messages                          |
| `@voloux/ui/temporal`    | Calendars, date pickers, date range pickers, duration pickers, schedule views, and time pickers                                                    |
| `@voloux/ui/typography`  | Blockquotes, code blocks, headings, highlights, inline code, keycaps, and body text                                                                |

_Source: `packages/ui/src/domains/*.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
