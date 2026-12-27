import type { PhosphorColor } from '@videocontrol/video-core'
import { PHOSPHOR_COLORS, cssColor } from '@/lib/rendering'
import { typedKeys } from '@/lib/typedKeys'

interface ColorSwatchProps {
  value: PhosphorColor
  onChange: (color: PhosphorColor) => void
}

/** One button for each phosphor color. */
export function ColorSwatch({ value, onChange }: ColorSwatchProps) {
  return (
    <div className="flex gap-2">
      {typedKeys(PHOSPHOR_COLORS).map((color) => {
        const fill = cssColor(PHOSPHOR_COLORS[color])
        return (
          <button
            key={color}
            onClick={() => onChange(color)}
            className={`
              w-6 h-6 rounded-full transition-all
              ${value === color ? 'ring-2 ring-white ring-offset-2 ring-offset-crt-panel' : ''}
            `}
            style={{
              backgroundColor: fill,
              boxShadow: value === color ? `0 0 12px ${fill}` : 'none',
            }}
            title={color.charAt(0).toUpperCase() + color.slice(1)}
          />
        )
      })}
    </div>
  )
}
