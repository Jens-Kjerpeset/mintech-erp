import React, { useEffect, useId, useRef, useState } from 'react';
import { useDrag } from '@use-gesture/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTimes } from '@fortawesome/free-solid-svg-icons';
import { Button } from './button';
import { cn } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  disableDrag?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Consolidated accessible Drawer/Sheet primitive built on native `<dialog>` with `showModal()`.
 * - Mobile: bottom sheet with live vertical drag-to-dismiss visual feedback on the grab handle.
 * - Desktop (`md:`): right-side slide-over drawer.
 * - Unmounts contents when closed so offscreen controls are never tabbable.
 * - Handles Escape, inert background, focus containment, focus return, and click-outside light dismiss.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  headerExtra,
  footer,
  disableDrag = false,
  children,
  className,
}: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const [dragY, setDragY] = useState(0);
  const titleId = useId();
  const { t } = useTranslation();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    setDragY(0);
    onOpenChange(false);
  };

  const bindDrag = useDrag(
    ({ movement: [, my], velocity: [, vy], direction: [, dy], active, last, cancel }) => {
      if (disableDrag) {
        cancel();
        return;
      }
      if (my < -30) {
        setDragY(0);
        cancel();
        return;
      }
      if (active) {
        setDragY(Math.max(0, my));
      }
      if (last) {
        if (my > 100 || (vy > 0.5 && dy > 0)) {
          handleClose();
        } else {
          setDragY(0);
        }
      }
    },
    {
      from: () => [0, 0],
      bounds: { top: 0 },
      axis: 'y',
      pointer: { touch: true },
    }
  );

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        setDragY(0);
        if (open) onOpenChange(false);
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDialog(e)) {
          handleClose();
        }
        pressedOutsideRef.current = false;
      }}
      style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
      className={cn(
        'fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none h-[85dvh] max-h-[85dvh]',
        'md:inset-y-0 md:right-0 md:left-auto md:w-full md:max-w-xl md:h-dvh md:max-h-dvh',
        'p-0 bg-[var(--card-bg)] text-[var(--text-base)]',
        'border-t-4 md:border-t-0 md:border-l-4 border-[var(--border-brutal)]',
        'rounded-t-2xl md:rounded-none shadow-[0_-4px_0_0_var(--shadow-brutal)] md:shadow-[-8px_0_0_0_var(--shadow-brutal)]',
        'backdrop:bg-black/60 backdrop:backdrop-blur-[2px]',
        'open:flex flex-col overflow-hidden',
        dragY === 0 && 'transition-transform duration-200',
        className
      )}
    >
      {open && (
        <>
          {/* Mobile Drag Handle Bar — touch-none scoped strictly to handle so content scrolls naturally */}
          <div
            {...bindDrag()}
            className="md:hidden w-full flex justify-center py-3 cursor-grab active:cursor-grabbing shrink-0 touch-none select-none"
          >
            <div className="w-12 h-1.5 bg-zinc-300 dark:bg-zinc-600 rounded-full" />
          </div>

          {/* Header */}
          <div className="px-6 pt-2 md:pt-6 pb-4 flex justify-between items-start gap-4 flex-none border-b-4 border-[var(--border-brutal)]">
            <div className="min-w-0 flex-1">
              <h1 id={titleId} className="text-2xl font-black tracking-widest break-words">
                {title}
              </h1>
              {headerExtra && <div className="mt-2">{headerExtra}</div>}
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleClose}
              aria-label={t('app.close')}
              className="shrink-0"
            >
              <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
            </Button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

          {/* Optional Sticky Footer */}
          {footer && (
            <div className="flex-none p-4 bg-[var(--card-bg)] border-t-4 border-[var(--border-brutal)] pb-6 md:pb-4">
              {footer}
            </div>
          )}
        </>
      )}
    </dialog>
  );
}

interface ModalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  children: React.ReactNode;
  maxWidthClassName?: string;
}

/**
 * Centered accessible modal dialog built on native `<dialog>` with `showModal()`.
 */
export function ModalDialog({
  open,
  onOpenChange,
  title,
  children,
  maxWidthClassName = 'max-w-lg',
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const { t } = useTranslation();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) onOpenChange(false);
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDialog(e)) {
          onOpenChange(false);
        }
        pressedOutsideRef.current = false;
      }}
      className={cn(
        'm-auto w-[calc(100%-2rem)] bg-[var(--card-bg)] text-[var(--text-base)]',
        'border-4 border-[var(--border-brutal)] p-0 shadow-[8px_8px_0_0_var(--shadow-brutal)]',
        'max-h-[90dvh] overflow-hidden open:flex flex-col',
        'backdrop:bg-black/60 backdrop:backdrop-blur-[2px]',
        maxWidthClassName
      )}
    >
      {open && (
        <>
          <div className="flex justify-between items-center gap-4 px-6 py-4 border-b-4 border-[var(--border-brutal)] flex-none">
            <h1 id={titleId} className="text-2xl font-black tracking-widest flex items-center gap-3">
              {title}
            </h1>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => onOpenChange(false)}
              aria-label={t('app.close')}
              className="shrink-0"
            >
              <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">{children}</div>
        </>
      )}
    </dialog>
  );
}
