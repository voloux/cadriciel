// LABEL counts: clicking one activates its control, which must not also press the container.
const INTERACTIVE_TAGS = new Set([
  "BUTTON",
  "A",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "SUMMARY",
  "LABEL",
]);
const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "checkbox",
  "radio",
  "switch",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "tab",
  "slider",
  "spinbutton",
  "textbox",
  "searchbox",
  "combobox",
  "listbox",
  "treeitem",
]);

function readTagName(node: object): string | null {
  if ("tagName" in node && typeof node.tagName === "string") {
    return node.tagName.toUpperCase();
  }
  return null;
}

function hasGetAttribute(
  node: object,
): node is { readonly getAttribute: (name: string) => unknown } {
  return "getAttribute" in node && typeof node.getAttribute === "function";
}

function readRoleAttribute(node: object): string | null {
  if (hasGetAttribute(node)) {
    const raw = node.getAttribute("role");
    if (typeof raw === "string") {
      return raw.toLowerCase();
    }
  }
  return null;
}

export function isNestedInteractiveEvent(event: unknown): boolean {
  if (typeof event !== "object" || event === null || !("target" in event)) {
    return false;
  }

  const currentTarget = "currentTarget" in event ? event.currentTarget : null;
  let node: unknown = event.target;

  while (typeof node === "object" && node !== null && node !== currentTarget) {
    const tag = readTagName(node);
    if (tag !== null && INTERACTIVE_TAGS.has(tag)) {
      return true;
    }
    const role = readRoleAttribute(node);
    if (role !== null && INTERACTIVE_ROLES.has(role)) {
      return true;
    }
    node = "parentElement" in node ? node.parentElement : null;
  }

  return false;
}
