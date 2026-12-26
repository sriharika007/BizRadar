import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2.5 rounded-full font-medium whitespace-nowrap transition-[background-color,color,border-color,transform] duration-300 ease-soft active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      tone: {
        primary: "bg-ink text-ground hover:bg-ink-deep",
        outline: "border border-line-strong text-ink hover:border-ink hover:bg-ink hover:text-ground",
        marigold: "bg-marigold text-ink-deep hover:bg-paper",
        outlineDark: "border border-ground/45 text-ground hover:bg-ground hover:text-ink",
        float: "bg-paper text-ink shadow-[0_2px_10px_rgb(7_42_46/0.18)] hover:bg-ink hover:text-ground",
      },
      size: {
        sm: "h-11 px-5 text-base",
        md: "h-12 px-6 text-[1.0625rem]",
        lg: "h-14 px-8 text-lg",
        /** Two side by side on the smallest phones. */
        pair: "h-13 flex-1 px-4 text-[1.0625rem] md:h-14 md:px-8 md:text-lg",
        icon: "size-11",
      },
    },
    defaultVariants: { tone: "primary", size: "md" },
  },
);

type Styles = VariantProps<typeof buttonStyles>;

export function Button({ className, tone, size, type = "button", ...props }: ComponentProps<"button"> & Styles) {
  return <button type={type} className={cn(buttonStyles({ tone, size }), className)} {...props} />;
}

export function ButtonLink({ className, tone, size, ...props }: ComponentProps<typeof Link> & Styles) {
  return <Link className={cn(buttonStyles({ tone, size }), className)} {...props} />;
}
