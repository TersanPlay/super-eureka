'use client';

import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';

export function Drawer({ isOpen, onClose, title, children, footer, headerActions, desktopWidth = 'half' }) {
  const desktopWidthClass = desktopWidth === 'seventy' ? 'lg:w-[70vw]' : 'lg:w-1/2';
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className={`fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-card text-foreground shadow-2xl outline-none transition-transform duration-200 data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full sm:w-[min(88vw,720px)] ${desktopWidthClass}`}>
          <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-4 sm:gap-3 sm:px-6 sm:py-5 lg:px-8">
            <Dialog.Title className="min-w-0 flex-1 text-lg font-semibold">{title}</Dialog.Title>
            {headerActions && <div className="flex shrink-0 items-center gap-2">{headerActions}</div>}
            <Dialog.Close
              aria-label="Fechar painel"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            {children}
          </div>

          {footer && (
            <div className="shrink-0 border-t border-border bg-card px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
              {footer}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
