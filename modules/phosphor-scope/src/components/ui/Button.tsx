import type { ButtonHTMLAttributes } from 'react'

/** Whole class names, because Tailwind looks for them in the source. */
const TONES = {
  phosphor: {
    active: 'border-phosphor-green text-phosphor-green bg-phosphor-green/5',
    inactive: 'hover:border-phosphor-green hover:text-phosphor-green',
  },
  record: {
    active: 'border-red-500 text-red-500 bg-red-500/10',
    inactive: 'hover:border-red-500 hover:text-red-500',
  },
}

const SIZES = {
  icon: 'px-3 text-sm',
  small: 'px-3 text-xs font-medium uppercase tracking-wide',
  normal: 'px-4 text-xs font-medium uppercase tracking-wide',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Whether what the button controls is on. */
  active?: boolean
  tone?: keyof typeof TONES
  size?: keyof typeof SIZES
}

export function Button({
  active = false,
  tone = 'phosphor',
  size = 'normal',
  className = '',
  ...props
}: ButtonProps) {
  const { active: on, inactive } = TONES[tone]
  return (
    <button
      className={`
        py-1.5 border transition-all ${SIZES[size]}
        ${active ? on : `border-crt-border text-gray-500 ${inactive}`}
        disabled:opacity-30 disabled:cursor-not-allowed ${className}
      `}
      {...props}
    />
  )
}
