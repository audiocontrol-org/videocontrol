/** Formats seconds as MM:SS, without the fraction. */
export function formatElapsedTime(seconds: number): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const whole = Math.floor(seconds)
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`
}
