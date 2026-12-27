# @videocontrol/text-overlay

Generate professional text overlay videos from YAML definitions. Export as ProRes 4444 with alpha channel for compositing in DaVinci Resolve, Final Cut Pro, and other NLEs.

## Features

- **5 overlay templates**: Title, Lower-Third, Callout, Code, Parameter
- **7 transition types**: cut, fade, slide-up/down/left/right, typewriter
- **Multi-section overlays**: Lines that appear one after another
- **Browser editor**: YAML on the left, a live preview on the right
- **Custom CSS styles**: Apply any CSS property to overlays
- **YAML-based workflow**: Define overlays in human-readable format
- **ProRes 4444 output**: Full alpha channel support for compositing
- **CLI tools**: render, validate, templates, init commands

## Quick Start

```bash
# This module has its own dependencies and lockfile, separate from the
# repository root. Install and run every command from modules/text-overlay.
cd modules/text-overlay
pnpm install

# Start the YAML editor with a live preview
pnpm dev:editor

# Generate sample project file
pnpm cli init -o my-project.yaml

# Validate a project file
pnpm cli validate my-project.yaml

# Render to ProRes 4444
pnpm cli render my-project.yaml -o output.mov
```

## Project File Format

```yaml
project:
  name: "My Video Overlays"
  resolution: [1920, 1080]
  framerate: 30
  # duration is optional - calculated from overlay timings if not specified

defaults:
  font: "Inter"
  transition:
    in: fade
    out: fade
    duration: 0.25
  # Default styles applied to all overlays
  style:
    textShadow: "0 2px 10px rgba(0, 0, 0, 0.5)"

theme:
  secondary: "#1E293B"
  text: "#F8FAFC"
  accent: "#F59E0B"

overlays:
  - type: title
    title: "Welcome"
    in: "0:01.000"
    out: "0:05.000"
    style:
      fontWeight: 900
      letterSpacing: "0.05em"

  - type: lower-third
    title: "Speaker Name"
    subtitle: "Job Title"
    in: "0:06.000"
    out: "0:12.000"
    position: bottom-left
```

## CLI Commands

Run these from `modules/text-overlay`. Relative paths are relative to that directory.

### `pnpm cli render <project>`
Render a YAML project to video.

```bash
pnpm cli render project.yaml -o output.mov
pnpm cli render project.yaml -o frames/ --format png-sequence
pnpm cli render project.yaml --range 0:45-1:00
```

Options:
- `-o, --output <path>`: Output file path (default: output.mov)
- `--format <format>`: prores, png-sequence, or webm (default: prores). All three keep the transparent background
- `--range <start-end>`: Part of the project to render; see below
- `--concurrency <n>`: Parallel render threads (default: 4)

A `--range` end works differently for frames and times:

- A whole number is a frame, and the end frame is included: `45-49` renders 5 frames.
- A value with a colon or a decimal point is a time, and the range stops just before the end time: `0:45-1:00` renders exactly 15 seconds and may end at the project's end. `45.5` means 45.5 seconds.
- Each side follows its own rule, so at 30 fps `45-0:02` renders frames 45 to 59.

A malformed or reversed range, or one that goes past the end of the project, is an error.

### `pnpm cli validate <project>`
Validate a YAML project without rendering.

```bash
pnpm cli validate project.yaml
```

### `pnpm cli templates`
List available overlay templates and their properties.

```bash
pnpm cli templates
```

### `pnpm cli init`
Generate a sample project file.

```bash
pnpm cli init                      # print it
pnpm cli init -o my-project.yaml   # write it to a file
```

`init -o` never overwrites an existing file.

## Editor

```bash
pnpm dev:editor
```

This opens http://localhost:3001/editor.html, with the YAML on the left and a preview on the right. The preview follows your typing.

- An error is marked on its line and listed at the bottom of the preview. Until you fix it, the preview keeps the last version without errors, if there is one.
- The editor keeps your text in the browser's local storage, not in a file. Copy it into a file to validate or render it with the CLI.

## Overlay Templates

### Title
Centered title text with optional subtitle.

```yaml
- type: title
  title: "Main Title"
  subtitle: "Optional subtitle"
  in: "0:01.000"
  out: "0:05.000"
  fontSize: 120
  transition:
    in: fade
    out: fade
    duration: 0.5
```

### Lower-Third
Name/title bar at bottom of screen.

```yaml
- type: lower-third
  title: "Speaker Name"
  subtitle: "Role or Title"
  in: "0:06.000"
  out: "0:12.000"
  position: bottom-left  # bottom-left, bottom-center, bottom-right, top-left, top-center, top-right, center
```

### Callout
Positioned label with optional arrow pointing to a target. `position` must be `[x, y]` in pixels, `[100, 100]` by default. A named position such as `center` is an error.

```yaml
- type: callout
  title: "Look here!"
  in: "0:15.000"
  out: "0:20.000"
  position: [800, 300]
  arrow: true
  arrow_target: [600, 400]
```

### Code
Syntax-highlighted code block using Shiki. `syntax` defaults to `typescript` and `theme` to `github-dark`; a language or theme that Shiki does not know is an error, in the editor, `validate` and `render` alike. The colors come from the theme, so `color` has no effect.

```yaml
- type: code
  title: |
    function example() {
      return "hello";
    }
  in: "0:25.000"
  out: "0:35.000"
  syntax: typescript
  theme: github-dark
  position: center
```

### Parameter
Key-value display for measurements or settings. `fontSize` is the size of the value, 36 by default. The label and the unit keep their proportions to it.

```yaml
- type: parameter
  label: "Threshold"
  value: "-18"
  unit: "dB"
  in: "0:40.000"
  out: "0:50.000"
  position: [100, 100]
```

## Multi-Section Overlays

A lower-third can have several sections that appear at different times. Use the optional `title` field for a heading above them.

- Each section can have its own `in`, which must be before the overlay's `out`. Without one, it appears with the overlay.
- All sections disappear together, with the overlay. A section accepts its own `out`, but it has no effect.
- A section's own `transition` sets how it appears. Without one, it uses the overlay's. It slides and types exactly as an overlay does.
- The panel has room for every section from the start, so it does not grow.

```yaml
- type: lower-third
  title: "Speaker"      # Optional heading above sections
  in: "0:06.000"
  out: "0:12.000"
  position: bottom-left
  transition:
    in: fade
    out: fade
  sections:
    - text: "Your Name"
      in: "0:06.000"    # Fades in first
    - text: "Your Title"
      in: "0:06.500"    # Fades in 0.5s later
    - text: "Your Company"
      in: "0:07.000"    # Fades in 1s later
      style:
        fontStyle: italic
```

The `title` field is the primary text content for all overlay types. For multi-section overlays, `title` serves as an optional heading above the sections.

## Custom Styles

Apply any CSS property (camelCase) to overlays or sections:

```yaml
- type: title
  title: "Styled Title"
  in: "0:01.000"
  out: "0:05.000"
  style:
    fontWeight: 900
    letterSpacing: "0.05em"
    textTransform: uppercase
    textShadow: "0 0 20px rgba(255, 0, 0, 0.8)"
```

Style inheritance order (later overrides earlier):
1. Template defaults
2. `defaults.style` (project-wide)
3. `overlay.style` (per-overlay)
4. `section.style` (per-section)

Two exceptions:

- A `fontFamily` in `defaults.style` does not apply to code, which needs letters of equal width. To change the font of a code overlay, set `fontFamily` in its own `style`.
- `opacity` and `transform` in a section's `style`, or in the style it takes from its overlay, have no effect on the section. Its transition sets both.

## Transitions

An overlay can have an entry (`in`) and an exit (`out`) transition:

| Transition | Description |
|------------|-------------|
| `cut` | Instant on/off |
| `fade` | Opacity fade |
| `slide-up` | Slide in from below |
| `slide-down` | Slide in from above |
| `slide-left` | Slide in from right |
| `slide-right` | Slide in from left |
| `typewriter` | Characters appear one by one. 20 per second, whatever the `duration`. Only as the `in` of a title, callout, lower-third or section; elsewhere it acts like `cut` |

```yaml
transition:
  in: slide-up
  out: fade
  duration: 0.3
```

`duration` is in seconds, and is 0.25 if you leave it out.

An overlay without a `transition` block uses `defaults.transition`. If the project has none either:

- Titles, callouts, code and parameters fade in and out.
- A lower-third slides up to enter and down to leave, or fades if it has sections.

A `transition` block replaces those defaults completely. A side that you leave out of the block becomes `cut`, and a missing `duration` becomes 0.25 seconds, even if `defaults.transition` says something else.

## Timecode Formats

Overlay and section `in` and `out` times use these formats:

- `"MM:SS.mmm"` - Minutes, seconds, milliseconds (e.g., "1:30.500")
- `"SS.mmm"` - Seconds and milliseconds (e.g., "45.250")
- `123` - Frame number

After a colon, seconds must be below 60.

Quote decimals in `in` and `out`. YAML reads an unquoted `45.250` as a number, and unquoted numbers are frame numbers, so unquoted decimals are rejected. Times with a colon, such as `0:50`, work with or without quotes.

The project `duration` is different: **a number without quotes is seconds, not frames**, as in a transition's `duration`.

- `duration: 10` is 10 seconds and `duration: 2.5` is 2.5 seconds.
- `duration: "0:10"` and `duration: "2.5"` also work.
- `duration: "10"` is an error, because a quoted whole number means frames elsewhere. Write `10` or `"0:10"`.

If the project has a `duration`, no overlay or section may end after it. Without one, the project ends with its last overlay.

Unknown keys are errors everywhere except inside `style`, so a misspelled key is reported instead of ignored.

## Development

```bash
# Start the YAML editor
pnpm dev:editor

# Start Remotion Studio
pnpm dev

# Type check
pnpm typecheck

# Run unit tests
pnpm test

# Run all integration tests: the three suites below, one after the other
pnpm test:integration

# Run one of them
pnpm test:cli      # the command-line tool
pnpm test:render   # short renders, decoded with ffmpeg
pnpm test:e2e      # the editor in Chromium
```

The integration tests start processes, renders and browsers, so CI does not run them. The [root README](../../README.md#requirements) says what they need.

## Project Structure

```
src/
├── cli/           # CLI entry point and commands
├── editor/        # Browser editor with a live preview
├── parser/        # YAML parsing and Zod schemas
├── templates/     # Remotion overlay components
├── transitions/   # Animation utilities
├── composition/   # Main Remotion composition
└── utils/         # Timing utilities
```

## License

The code in this module is licensed under Apache-2.0.

It depends on [Remotion](https://www.remotion.dev), which has its own license. Remotion's license is not open source, and some companies need to buy a license to use it. Check the [Remotion license page](https://www.remotion.dev/docs/license) before using this module.
