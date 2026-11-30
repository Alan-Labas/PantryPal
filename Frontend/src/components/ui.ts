// Enotni dizajnerski gradniki aplikacije PantryPal (Linear / Notion navdih, umirjena temna paleta).

export const inputClass =
  'w-full min-w-0 h-10 px-3.5 rounded-lg border border-border bg-bg text-fg text-sm ' +
  'placeholder:text-muted/65 transition-colors duration-150 ' +
  'hover:border-muted/50 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-soft'

export const selectClass =
  'w-full min-w-0 h-10 px-3 rounded-lg border border-border bg-bg text-fg text-sm ' +
  'transition-colors duration-150 hover:border-muted/50 ' +
  'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-soft cursor-pointer'

export const labelClass = 'text-[13px] font-medium text-muted'

export const buttonClass =
  'inline-flex w-full items-center justify-center gap-2 h-10 px-4 rounded-lg border border-transparent ' +
  'bg-primary text-primary-fg text-sm font-semibold cursor-pointer transition-all duration-150 ' +
  'hover:bg-primary-hover active:scale-[0.99] ' +
  'focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ' +
  'disabled:opacity-55 disabled:cursor-not-allowed'

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 h-10 px-3.5 rounded-lg border border-border ' +
  'bg-surface text-fg text-sm font-medium cursor-pointer transition-colors duration-150 ' +
  'hover:bg-surface-hover hover:border-muted/45 active:scale-[0.99] ' +
  'focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ' +
  'disabled:opacity-55 disabled:cursor-not-allowed'

export const ghostButtonClass =
  'inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-muted ' +
  'cursor-pointer transition-colors duration-150 hover:bg-surface-hover hover:text-fg ' +
  'disabled:opacity-50 disabled:cursor-not-allowed'

export const dangerGhostButtonClass =
  'inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium text-muted ' +
  'cursor-pointer transition-colors duration-150 hover:bg-danger-soft hover:text-danger ' +
  'disabled:opacity-50 disabled:cursor-not-allowed'

export const iconButtonClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted ' +
  'cursor-pointer transition-colors duration-150 hover:bg-surface-hover hover:text-fg ' +
  'focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2'

export const cardClass =
  'rounded-xl border border-border bg-surface p-5 shadow-card transition-colors duration-150'

export const subtleCardClass =
  'rounded-xl border border-border bg-surface/85 p-4 transition-colors duration-150'

export const badgeBase =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap'

export const badgePrimary = `${badgeBase} bg-primary-soft text-primary`
export const badgeSecondary = `${badgeBase} bg-secondary-soft text-secondary`
export const badgeWarning = `${badgeBase} bg-warning-soft text-warning`
export const badgeDanger = `${badgeBase} bg-danger-soft text-danger`
export const badgeNeutral = `${badgeBase} bg-surface-elevated text-muted border border-border-subtle`

export const navLinkClass =
  'group relative flex items-center gap-3 h-9 px-3 rounded-lg text-[13.5px] font-medium cursor-pointer ' +
  'transition-colors duration-150 no-underline hover:no-underline'

export const navLinkIdle = 'text-muted hover:bg-surface/70 hover:text-fg'
export const navLinkActive = 'bg-primary-soft text-fg font-semibold'
