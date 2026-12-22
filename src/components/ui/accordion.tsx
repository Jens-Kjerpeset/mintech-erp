import React, { createContext, useContext, useId, useState } from 'react';
import { cn } from '../../lib/utils';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons';

interface AccordionContextValue {
  value: string | undefined;
  onValueChange: (value: string) => void;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

interface AccordionProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: 'single';
  collapsible?: boolean;
  value?: string | undefined;
  defaultValue?: string;
  onValueChange?: (value: string | undefined) => void;
}

export function Accordion({
  collapsible = true,
  value: controlledValue,
  defaultValue,
  onValueChange,
  className,
  children,
  ...props
}: AccordionProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState<string | undefined>(defaultValue);
  const isControlled = controlledValue !== undefined || onValueChange !== undefined;
  const activeValue = isControlled ? controlledValue : uncontrolledValue;

  const handleToggle = (itemValue: string) => {
    const nextValue = activeValue === itemValue && collapsible ? undefined : itemValue;
    if (!isControlled) {
      setUncontrolledValue(nextValue);
    }
    onValueChange?.(nextValue);
  };

  return (
    <AccordionContext.Provider value={{ value: activeValue, onValueChange: handleToggle }}>
      <div className={cn('space-y-4', className)} {...props}>
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

interface AccordionItemContextValue {
  value: string;
  triggerId: string;
  contentId: string;
}

const AccordionItemContext = createContext<AccordionItemContextValue | null>(null);

interface AccordionItemProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

export function AccordionItem({ value, className, children, ...props }: AccordionItemProps) {
  const baseId = useId();
  const triggerId = `${baseId}-trigger`;
  const contentId = `${baseId}-content`;

  return (
    <AccordionItemContext.Provider value={{ value, triggerId, contentId }}>
      <div
        className={cn(
          'border-4 border-[var(--border-brutal)] bg-[var(--card-bg)] shadow-[4px_4px_0_0_var(--shadow-brutal)]',
          className
        )}
        {...props}
      >
        {children}
      </div>
    </AccordionItemContext.Provider>
  );
}

type AccordionTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function AccordionTrigger({ className, children, ...props }: AccordionTriggerProps) {
  const accordion = useContext(AccordionContext);
  const item = useContext(AccordionItemContext);
  if (!accordion || !item) {
    throw new Error('AccordionTrigger must be used inside AccordionItem and Accordion');
  }

  const isOpen = accordion.value === item.value;

  return (
    <h2 className="m-0">
      <button
        id={item.triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={item.contentId}
        onClick={() => accordion.onValueChange(item.value)}
        className={cn(
          'flex w-full items-center justify-between p-5 font-black tracking-widest text-lg transition-colors hover:bg-[var(--muted-bg)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--text-base)] cursor-pointer text-left',
          className
        )}
        data-state={isOpen ? 'open' : 'closed'}
        {...props}
      >
        {children}
        <FontAwesomeIcon
          icon={faChevronDown}
          aria-hidden="true"
          className={cn(
            'h-5 w-5 shrink-0 transition-transform duration-200',
            isOpen && 'rotate-180'
          )}
        />
      </button>
    </h2>
  );
}

type AccordionContentProps = React.HTMLAttributes<HTMLDivElement>;

export function AccordionContent({ className, children, ...props }: AccordionContentProps) {
  const accordion = useContext(AccordionContext);
  const item = useContext(AccordionItemContext);
  if (!accordion || !item) {
    throw new Error('AccordionContent must be used inside AccordionItem and Accordion');
  }

  const isOpen = accordion.value === item.value;

  return (
    <div
      id={item.contentId}
      role="region"
      aria-labelledby={item.triggerId}
      hidden={!isOpen}
      className={cn(
        'p-5 pt-0 border-t-2 border-[var(--border-brutal)]',
        !isOpen && 'hidden',
        className
      )}
      {...props}
    >
      <div className="pt-4">{children}</div>
    </div>
  );
}
