"use client";

import { Accordion as Primitive } from "radix-ui";
import type { ReactNode } from "react";

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
}

/** Opens and closes with CSS alone, so it works the same before and after the motion library loads. */
export function Accordion({ items, defaultOpen }: { items: AccordionItem[]; defaultOpen?: string }) {
  return (
    <Primitive.Root type="single" collapsible defaultValue={defaultOpen} className="border-t border-line">
      {items.map((item) => (
        <Primitive.Item key={item.id} value={item.id} className="border-b border-line">
          <Primitive.Header asChild>
            <h3>
              <Primitive.Trigger className="group flex w-full items-start justify-between gap-6 py-6 text-left heading-sm">
                {item.title}
                <span aria-hidden className="relative mt-1.5 size-4 shrink-0">
                  <span className="absolute inset-x-0 top-1/2 h-px bg-current" />
                  <span className="absolute inset-y-0 left-1/2 w-px bg-current transition-transform duration-300 ease-soft group-data-[state=open]:scale-y-0" />
                </span>
              </Primitive.Trigger>
            </h3>
          </Primitive.Header>
          <Primitive.Content className="overflow-hidden contain-[layout_paint] data-[state=closed]:animate-shut data-[state=open]:animate-open">
            <div className="max-w-[62ch] pr-8 pb-7 text-muted">{item.content}</div>
          </Primitive.Content>
        </Primitive.Item>
      ))}
    </Primitive.Root>
  );
}
