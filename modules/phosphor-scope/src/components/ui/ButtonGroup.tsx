import { Button } from './Button'

interface ButtonGroupProps<T extends string> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

export function ButtonGroup<T extends string>({
  options,
  value,
  onChange,
}: ButtonGroupProps<T>) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((option) => (
        <Button
          key={option.value}
          size="small"
          active={value === option.value}
          onClick={() => onChange(option.value)}
          className="flex-1"
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}
