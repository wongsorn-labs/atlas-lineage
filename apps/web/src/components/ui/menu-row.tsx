import * as React from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MenuRowProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon;
  label: string;
  /** Short status at the end of the row, such as a count. */
  note?: React.ReactNode;
}

/** A full-width labelled row in the user menu. Pass it as a dialog trigger's `render`. */
const MenuRow = React.forwardRef<HTMLButtonElement, MenuRowProps>(({ icon: Icon, label, note, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(
      'flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
      className,
    )}
    {...props}
  >
    <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    <span className="min-w-0 flex-1">{label}</span>
    {note != null && <span className="shrink-0 text-muted-foreground">{note}</span>}
    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
  </button>
));
MenuRow.displayName = 'MenuRow';

export { MenuRow };
