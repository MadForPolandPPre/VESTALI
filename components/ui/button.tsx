import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-bold transition-colors disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary-hover",
        outline: "border-2 border-input bg-background text-foreground hover:border-primary-strong hover:bg-primary-soft",
        ghost: "text-foreground hover:bg-primary-soft hover:text-primary-strong",
        link: "h-auto px-0 text-primary-strong underline decoration-secondary decoration-2 underline-offset-4 hover:text-foreground hover:decoration-primary-strong",
      },
      size: {
        default: "min-h-12 px-6 py-2 text-[1.0625rem]",
        sm: "min-h-11 px-4 py-1.5 text-[1.0625rem]",
        lg: "min-h-14 px-8 py-3 text-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
