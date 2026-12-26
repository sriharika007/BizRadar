"use client";

import { Dialog } from "radix-ui";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  /** `right` slides over from the side. `bottom` rises from the thumb's side of a phone. */
  from?: "right" | "bottom";
  /** Shown in place of the plain title. */
  head?: ReactNode;
}

/** Opens and closes with plain CSS transforms, so it is as smooth on a slow phone as on a fast computer. */
export function Drawer({ open, onOpenChange, title, description, children, footer, from = "right", head }: DrawerProps) {
  const cameFrom = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-deep/45 will-change-[opacity] data-[state=closed]:animate-shade-out data-[state=open]:animate-shade-in" />
        <Dialog.Content
          data-own-keys
          // The buttons that open drawers live elsewhere on the page, so focus is handed back by hand.
          onOpenAutoFocus={() => {
            cameFrom.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            cameFrom.current?.focus({ preventScroll: true });
          }}
          className={cn(
            "fixed z-50 flex flex-col bg-ground text-ink outline-none will-change-transform contain-[layout_paint]",
            from === "right"
              ? "inset-y-0 right-0 w-full max-w-[28rem] data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in"
              : "inset-x-0 bottom-0 max-h-[88svh] data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in",
          )}
        >
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            {head && <div className="min-w-0 flex-1">{head}</div>}
            <Dialog.Title className={head ? "sr-only" : "heading-sm"}>{title}</Dialog.Title>
            <Dialog.Close className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/8">
              <Icon name="close" />
              <span className="sr-only">Close</span>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{description}</Dialog.Description>
          <div className="flex-1 overflow-y-auto overscroll-contain px-6">{children}</div>
          {footer && <div className="border-t border-line px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
