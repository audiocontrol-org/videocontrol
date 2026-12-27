import type { Config } from 'tailwindcss'
import { PHOSPHOR_COLORS, cssColor } from './src/lib/rendering/colors'

// Tailwind cannot resolve the @/ alias in this file
const phosphor = Object.fromEntries(
  Object.entries(PHOSPHOR_COLORS).map(([name, color]) => [
    name,
    cssColor(color),
  ])
)

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        phosphor,
        crt: {
          bg: '#0a0a0a',
          panel: '#141414',
          border: '#2a2a2a',
        },
      },
      fontFamily: {
        mono: ['IBM Plex Mono', 'monospace'],
        display: ['Space Mono', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config
