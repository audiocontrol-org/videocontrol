import type { ZodTypeAny } from "zod";
import {
  DEFAULT_TRANSITION_SECONDS,
  OverlaySchema,
  TransitionTypeSchema,
  type OverlayType,
} from "@/parser/schema";
import {
  SECTIONS_TRANSITION,
  TEMPLATES,
  TEXT_COLOR,
  type ThemeColor,
} from "@/templates/template-info";
import { TIMECODE_FORMATS } from "@/utils/timing";

function isThemeColor(value: unknown): value is ThemeColor {
  return typeof value === "object" && value !== null && "theme" in value;
}

function describeValue(value: unknown): string {
  if (isThemeColor(value)) return `theme.${value.theme}`;
  return Array.isArray(value) ? `[${value.join(", ")}]` : String(value);
}

/** Describe a setting, with what the schema and the template know about it. */
function describeProperty(
  name: string,
  purpose: string,
  schema: ZodTypeAny,
  templateDefault: unknown
): string {
  if (!schema.isOptional()) return `${name} (required): ${purpose}`;
  const value: unknown = templateDefault ?? schema.parse(undefined);
  const suffix = value === undefined ? "" : ` (default: ${describeValue(value)})`;
  return `${name}: ${purpose}${suffix}`;
}

function describeTransition(type: OverlayType): string {
  const pair = (transition: { in: string; out: string }) =>
    `${transition.in}/${transition.out}`;
  const usual = pair(TEMPLATES[type].defaults.transition);
  return type === "lower-third"
    ? `${usual}, or ${pair(SECTIONS_TRANSITION)} with sections`
    : usual;
}

/** Describe every template and its settings, one line each. */
export function describeTemplates(): string[] {
  const templates = OverlaySchema.options.flatMap((option) => {
    const type = option.shape.type.value;
    const { description, properties } = TEMPLATES[type];
    const schemas = new Map<string, ZodTypeAny>(Object.entries(option.shape));
    const defaults = new Map<string, unknown>(
      Object.entries(TEMPLATES[type].defaults)
    );

    return [
      `📦 ${type}`,
      `   ${description}`,
      "",
      "   Properties:",
      ...Object.entries(properties).map(([name, purpose]) => {
        const schema = schemas.get(name);
        if (!schema) throw new Error(`A ${type} has no setting "${name}"`);
        const line = describeProperty(name, purpose, schema, defaults.get(name));
        return `     • ${line}`;
      }),
      `     • transition: Entry and exit animation (default: ${describeTransition(type)})`,
      "",
    ];
  });

  return [
    "Available overlay templates:",
    "",
    ...templates,
    "Common properties (all templates):",
    "  • id: Unique identifier for the overlay",
    `  • in (required): Start time (${TIMECODE_FORMATS})`,
    "  • out (required): End time",
    `  • transition.in: Entry animation (${TransitionTypeSchema.options.join(", ")})`,
    "  • transition.out: Exit animation",
    `  • transition.duration: Duration of each in seconds (default: ${DEFAULT_TRANSITION_SECONDS})`,
    `  • color: Text color (default: ${describeValue(TEXT_COLOR)})`,
    "  • style: CSS properties, in camelCase",
  ];
}

export async function templatesCommand(): Promise<void> {
  describeTemplates().forEach((line) => console.log(line));
}
