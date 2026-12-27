import { z } from "zod";

/** Message for a field that has to be present but is not */
export const MISSING_FIELD_MESSAGE = "Required field is missing";

/**
 * Timecode can be:
 * - "MM:SS.mmm" (e.g., "1:30.500")
 * - "SS.mmm" (e.g., "45.250")
 * - Integer frame number, 0 or greater
 */
const TimecodeSchema = z.union([z.string(), z.number()], {
  errorMap: (_issue, { data }) => ({
    message:
      data === undefined
        ? MISSING_FIELD_MESSAGE
        : 'Expected a timecode string (e.g., "0:30.000", "45.5") or frame number',
  }),
});

/**
 * Project duration. Strings are timecodes, but a number is seconds, like the
 * duration of a transition.
 */
const DurationSchema = z.union([z.string(), z.number()], {
  errorMap: () => ({
    message: 'Expected a number of seconds or a timecode string (e.g., "0:30")',
  }),
});

const FRAMERATE_MESSAGE = "Expected a number of frames per second above 0";
const PIXEL_SIZE_MESSAGE = "Expected a whole number of pixels above 0";
const TRANSITION_DURATION_MESSAGE = "Expected a number of seconds, 0 or more";

/** Width or height of the video */
const PixelSizeSchema = z
  .number()
  .int(PIXEL_SIZE_MESSAGE)
  .positive(PIXEL_SIZE_MESSAGE);

/**
 * Position can be a preset or pixel coordinates
 */
const PositionPresetSchema = z.enum([
  "bottom-left",
  "bottom-center",
  "bottom-right",
  "top-left",
  "top-center",
  "top-right",
  "center",
]);

const PixelPositionSchema = z.tuple([z.number(), z.number()]);

/** The ways to write a position, for people */
export const PIXEL_POSITION_FORMAT = "[x, y] in pixels";
export const POSITION_FORMATS = `${PositionPresetSchema.options.join(", ")}, or ${PIXEL_POSITION_FORMAT}`;

/** The position of something that points at a place, so no preset fits it */
const PointerPositionSchema = z.custom<PixelPosition>(
  (value) => PixelPositionSchema.safeParse(value).success,
  `Expected ${PIXEL_POSITION_FORMAT}. A callout cannot have a named position`
);

const PositionSchema = z.union([PositionPresetSchema, PixelPositionSchema], {
  errorMap: () => ({
    message: `Expected ${POSITION_FORMATS}`,
  }),
});

/**
 * Transition types
 */
const TransitionTypeSchema = z.enum([
  "cut",
  "fade",
  "slide-up",
  "slide-down",
  "slide-left",
  "slide-right",
  "typewriter",
]);

/** How long a transition takes when the project does not say */
export const DEFAULT_TRANSITION_SECONDS = 0.25;

/**
 * Transition configuration
 */
const TransitionSchema = z.object({
  in: TransitionTypeSchema.optional().default("cut"),
  out: TransitionTypeSchema.optional().default("cut"),
  duration: z
    .number()
    .finite(TRANSITION_DURATION_MESSAGE)
    .nonnegative(TRANSITION_DURATION_MESSAGE)
    .optional()
    .default(DEFAULT_TRANSITION_SECONDS),
}).strict();

/** The key of a transition in a project file */
export const TRANSITION_KEY = "transition";

/** The setting that everything with a transition has */
const TransitionSetting = { [TRANSITION_KEY]: TransitionSchema.optional() };

/**
 * Arbitrary CSS properties (camelCase keys, string/number values)
 */
const StyleSchema = z.record(
  z.string(),
  z.union([z.string(), z.number()], {
    errorMap: () => ({ message: "Expected a string or number" }),
  })
);

/**
 * Section within a multi-section overlay
 * Inherits in/out/transition from parent if not specified
 */
const SectionSchema = z.object({
  text: z.string(),
  in: TimecodeSchema.optional(),
  out: TimecodeSchema.optional(),
  ...TransitionSetting,
  style: StyleSchema.optional(),
}).strict();

/**
 * Base overlay properties shared by all types. Extending it keeps it strict.
 */
const BaseOverlaySchema = z.object({
  id: z.string().optional(),
  title: z.string().optional(),
  in: TimecodeSchema,
  out: TimecodeSchema,
  ...TransitionSetting,
  font: z.string().optional(),
  color: z.string().optional(),
  backgroundColor: z.string().optional(),
  style: StyleSchema.optional(),
  sections: z.array(SectionSchema).optional(),
}).strict();

/**
 * Title overlay - centered title text
 */
const TitleOverlaySchema = BaseOverlaySchema.extend({
  type: z.literal("title"),
  fontSize: z.number().default(120),
  position: PositionSchema.optional(),
  subtitle: z.string().optional(),
});

/**
 * Lower-third overlay - name/title bar at bottom
 */
const LowerThirdOverlaySchema = BaseOverlaySchema.extend({
  type: z.literal("lower-third"),
  fontSize: z.number().default(32),
  position: PositionSchema.default("bottom-left"),
  subtitle: z.string().optional(),
});

/**
 * Callout overlay - positioned label with optional arrow
 */
const CalloutOverlaySchema = BaseOverlaySchema.extend({
  type: z.literal("callout"),
  fontSize: z.number().default(24),
  position: PointerPositionSchema.default([100, 100]),
  arrow: z.boolean().optional().default(false),
  arrow_target: PixelPositionSchema.optional(),
});

/**
 * Code overlay - syntax highlighted code block
 */
const CodeOverlaySchema = BaseOverlaySchema.extend({
  type: z.literal("code"),
  fontSize: z.number().default(18),
  position: PositionSchema.default("center"),
  syntax: z.string().optional().default("typescript"),
  theme: z.string().optional().default("github-dark"),
  showLineNumbers: z.boolean().optional().default(true),
});

/**
 * Parameter overlay - key-value-unit display
 */
const ParameterOverlaySchema = BaseOverlaySchema.extend({
  type: z.literal("parameter"),
  fontSize: z.number().default(36),
  position: PositionSchema.default("center"),
  label: z.string(),
  value: z.string(),
  unit: z.string().optional(),
});

/**
 * Union of all overlay types
 */
export const OverlaySchema = z.discriminatedUnion("type", [
  TitleOverlaySchema,
  LowerThirdOverlaySchema,
  CalloutOverlaySchema,
  CodeOverlaySchema,
  ParameterOverlaySchema,
]);

/**
 * Theme configuration
 */
const ThemeSchema = z.object({
  primary: z.string().optional().default("#3B82F6"),
  secondary: z.string().optional().default("#1E293B"),
  text: z.string().optional().default("#F8FAFC"),
  accent: z.string().optional().default("#F59E0B"),
}).strict();

/**
 * Default configuration
 */
const DefaultsSchema = z.object({
  font: z.string().optional().default("Inter"),
  ...TransitionSetting,
  style: StyleSchema.optional(),
}).strict();

/**
 * Project configuration
 */
const ProjectConfigSchema = z.object({
  name: z.string(),
  resolution: z.tuple([PixelSizeSchema, PixelSizeSchema]).default([1920, 1080]),
  framerate: z
    .number()
    .finite(FRAMERATE_MESSAGE)
    .positive(FRAMERATE_MESSAGE)
    .default(30),
  duration: DurationSchema.optional(),
}).strict();

/**
 * Complete project schema
 */
export const ProjectSchema = z.object({
  project: ProjectConfigSchema,
  defaults: DefaultsSchema.default({}),
  theme: ThemeSchema.default({}),
  overlays: z.array(OverlaySchema),
}).strict();

// Export types derived from schemas
export type Timecode = z.infer<typeof TimecodeSchema>;
export type Position = z.infer<typeof PositionSchema>;
export type PositionPreset = z.infer<typeof PositionPresetSchema>;
export type PixelPosition = z.infer<typeof PixelPositionSchema>;
export type TransitionType = z.infer<typeof TransitionTypeSchema>;
export type Transition = z.infer<typeof TransitionSchema>;
export type Style = z.infer<typeof StyleSchema>;
export type Overlay = z.infer<typeof OverlaySchema>;
export type OverlayType = Overlay["type"];
export type OverlayOf<T extends OverlayType> = Extract<Overlay, { type: T }>;
export type Section = z.infer<typeof SectionSchema>;
export type Theme = z.infer<typeof ThemeSchema>;
export type Defaults = z.infer<typeof DefaultsSchema>;
export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;
export type Project = z.infer<typeof ProjectSchema>;

// Re-export schemas for external validation
export {
  TransitionTypeSchema,
  TransitionSchema,
  PositionPresetSchema,
  PixelPositionSchema,
  PositionSchema,
  ThemeSchema,
  DefaultsSchema,
  ProjectConfigSchema,
};
