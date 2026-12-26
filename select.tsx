import { useId, type ComponentProps } from "react";
import type { IconName } from "@/data/icons";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

/** The device's own picker, so it is easy with a thumb, a keyboard and a screen reader. */
export function Select({ label, icon, className, children, ...props }: ComponentProps<"select"> & { label: string; icon?: IconName }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block pb-1.5 font-medium">
        {label}
      </label>
      <div className="relative">
        {icon && <Icon name={icon} className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2" />}
        <select
          id={id}
          className={cn("h-12 w-full appearance-none border border-line-strong bg-paper pr-11 text-ink transition-colors hover:border-ink focus:outline-2 focus:-outline-offset-1 focus:outline-ink", icon ? "pl-11" : "pl-3.5")}
          {...props}
        >
          {children}
        </select>
        <Icon name="chevron" className="pointer-events-none absolute top-1/2 right-3.5 size-4.5 -translate-y-1/2" />
      </div>
    </div>
  );
}
