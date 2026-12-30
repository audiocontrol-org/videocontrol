import type { ProjectorSettings } from '@videocontrol/animation'
import { useScopeStore, useFilmStore, useRecordingStore } from '@/stores'
import type { ScopeParams } from '@/stores'
import { Slider, ButtonGroup, ColorSwatch, Section } from '@/components/ui'
import { VIDEO_FORMATS } from '@videocontrol/video-core'
import { DISPLAY_MODES } from '@/lib/displayModes'
import { typedKeys } from '@/lib/typedKeys'

const MODE_OPTIONS = DISPLAY_MODES.map(({ mode, label, key }) => ({
  value: mode,
  label: `${key} ${label}`,
}))

const FORMAT_OPTIONS = typedKeys(VIDEO_FORMATS).map((format) => ({
  value: format,
  label: VIDEO_FORMATS[format].name,
}))

interface SliderOptions<Name> {
  name: Name
  label: string
  min: number
  max: number
  step: number
}

type ScopeSlider = SliderOptions<Exclude<keyof ScopeParams, 'mode' | 'color'>>

const SCOPE_SECTIONS: { title: string; sliders: ScopeSlider[] }[] = [
  {
    title: 'Beam',
    sliders: [
      {
        name: 'persistence',
        label: 'Persistence',
        min: 0.5,
        max: 0.98,
        step: 0.01,
      },
      {
        name: 'glowIntensity',
        label: 'Glow Intensity',
        min: 0,
        max: 3,
        step: 0.1,
      },
      { name: 'beamWidth', label: 'Beam Width', min: 0.5, max: 5, step: 0.1 },
      { name: 'bloomRadius', label: 'Bloom', min: 0, max: 40, step: 1 },
    ],
  },
  {
    title: 'Signal',
    sliders: [
      { name: 'gain', label: 'Gain', min: 0.1, max: 4, step: 0.1 },
      { name: 'density', label: 'Density', min: 0.25, max: 3, step: 0.25 },
    ],
  },
  {
    title: 'CRT FX',
    sliders: [
      {
        name: 'scanlineAlpha',
        label: 'Scanlines',
        min: 0,
        max: 0.3,
        step: 0.01,
      },
      { name: 'noiseAmount', label: 'Noise', min: 0, max: 0.1, step: 0.005 },
      {
        name: 'flickerAmount',
        label: 'Flicker',
        min: 0,
        max: 0.1,
        step: 0.005,
      },
    ],
  },
]

const FILM_SLIDERS: SliderOptions<keyof ProjectorSettings>[] = [
  { name: 'grain', label: 'Grain', min: 0, max: 1, step: 0.05 },
  { name: 'weave', label: 'Gate Weave', min: 0, max: 2, step: 0.1 },
  { name: 'flicker', label: 'Flicker', min: 0, max: 0.6, step: 0.01 },
  { name: 'scratches', label: 'Scratches', min: 0, max: 1, step: 0.05 },
  { name: 'lightLeaks', label: 'Light Leaks', min: 0, max: 1, step: 0.05 },
  { name: 'dust', label: 'Dust & Hair', min: 0, max: 1, step: 0.05 },
  { name: 'colorFade', label: 'Color Fade', min: 0, max: 0.5, step: 0.01 },
]

interface SliderListProps<Name extends string> {
  sliders: SliderOptions<Name>[]
  values: Record<Name, number>
  onChange: (name: Name, value: number) => void
}

function SliderList<Name extends string>({
  sliders,
  values,
  onChange,
}: SliderListProps<Name>) {
  return sliders.map(({ name, ...options }) => (
    <Slider
      key={name}
      {...options}
      value={values[name]}
      onChange={(value) => onChange(name, value)}
    />
  ))
}

export function ControlPanel() {
  const scope = useScopeStore()
  const film = useFilmStore()
  const recording = useRecordingStore()

  return (
    <aside className="w-64 bg-crt-panel border-l border-crt-border overflow-y-auto flex-shrink-0 hidden lg:block">
      <div className="p-4">
        <Section title="Mode">
          <ButtonGroup
            options={MODE_OPTIONS}
            value={scope.params.mode}
            onChange={(mode) => scope.set('mode', mode)}
          />
        </Section>

        <Section title="Phosphor">
          <ColorSwatch
            value={scope.params.color}
            onChange={(color) => scope.set('color', color)}
          />
        </Section>

        {SCOPE_SECTIONS.map(({ title, sliders }) => (
          <Section key={title} title={title}>
            <SliderList
              sliders={sliders}
              values={scope.params}
              onChange={scope.set}
            />
          </Section>
        ))}

        <Section title="Film FX">
          <SliderList
            sliders={FILM_SLIDERS}
            values={film.params}
            onChange={film.set}
          />
        </Section>

        <Section title="Record">
          <ButtonGroup
            options={FORMAT_OPTIONS}
            value={recording.format}
            onChange={recording.setFormat}
          />
        </Section>
      </div>
    </aside>
  )
}
