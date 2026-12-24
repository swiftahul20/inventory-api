import type * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import {
  Button as ButtonPrimitive,
  Link as LinkPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  type LinkProps as LinkPrimitiveProps,
} from "react-aria-components"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[transform,background-color,border-color,filter] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 hover:-translate-y-[0.5px] data-[hovered]:-translate-y-[0.5px] active:translate-y-px active:scale-[0.97] active:brightness-[0.92] data-[pressed]:translate-y-px data-[pressed]:scale-[0.97] data-[pressed]:brightness-[0.92] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary)_92%,black_8%)] data-[hovered]:bg-[color-mix(in_oklch,var(--primary)_92%,black_8%)] active:bg-[color-mix(in_oklch,var(--primary)_86%,black_14%)] data-[pressed]:bg-[color-mix(in_oklch,var(--primary)_86%,black_14%)]",
        outline:
          "border-border bg-background text-foreground hover:border-foreground/20 hover:bg-muted/60 data-[hovered]:border-foreground/20 data-[hovered]:bg-muted/60 active:bg-muted data-[pressed]:bg-muted aria-expanded:bg-muted aria-expanded:text-foreground dark:bg-card/60 dark:hover:border-white/20 dark:hover:bg-muted/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary)_94%,black_6%)] data-[hovered]:bg-[color-mix(in_oklch,var(--secondary)_94%,black_6%)] active:bg-[color-mix(in_oklch,var(--secondary)_88%,black_12%)] data-[pressed]:bg-[color-mix(in_oklch,var(--secondary)_88%,black_12%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted/70 hover:text-foreground data-[hovered]:bg-muted/70 data-[hovered]:text-foreground active:bg-muted data-[pressed]:bg-muted aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/40",
        destructive:
          "bg-destructive/12 text-destructive hover:bg-destructive/18 data-[hovered]:bg-destructive/18 active:bg-destructive/24 data-[pressed]:bg-destructive/24 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/28 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:translate-y-0 hover:underline data-[hovered]:translate-y-0 active:translate-y-0 active:scale-[0.98] active:brightness-100 data-[pressed]:translate-y-0 data-[pressed]:scale-[0.98] data-[pressed]:brightness-100",
      },
      size: {
        default:
          "h-8 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-6 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        lg: "h-9 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: Omit<ButtonPrimitiveProps, "className"> &
  React.RefAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    className?: string
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

function LinkButton({
  className,
  variant = "default",
  size = "default",
  ...props
}: Omit<LinkPrimitiveProps, "className"> &
  VariantProps<typeof buttonVariants> & {
    className?: string
  }) {
  return (
    <LinkPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, LinkButton, buttonVariants }
