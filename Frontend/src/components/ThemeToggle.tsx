import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../theme/ThemeContext.tsx'
import { iconButtonClass } from './ui.ts'

export function ThemeToggle() {
  const { resolved, setPreference } = useTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'
  const label = resolved === 'dark' ? 'Preklopi na svetli način' : 'Preklopi na temni način'

  return (
    <button
      type="button"
      className={iconButtonClass}
      onClick={() => setPreference(next)}
      aria-label={label}
      title={label}
    >
      {resolved === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  )
}
