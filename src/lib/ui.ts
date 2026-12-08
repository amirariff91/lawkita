/**
 * Class-string helpers that replace the old shadcn/Radix React primitives.
 * Use on plain elements: <a class={button({ variant: "outline" })}>.
 */

type ButtonVariant = "default" | "outline" | "secondary" | "ghost" | "link" | "destructive";
type ButtonSize = "default" | "sm" | "lg" | "icon";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:shrink-0";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  default: "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
  outline: "border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground",
  secondary: "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  link: "text-primary underline-offset-4 hover:underline",
  destructive: "bg-destructive text-white shadow-xs hover:bg-destructive/90",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  default: "h-9 px-4 py-2",
  sm: "h-8 gap-1.5 px-3",
  lg: "h-11 px-6",
  icon: "size-11",
};

export function button(opts: { variant?: ButtonVariant; size?: ButtonSize; class?: string } = {}): string {
  return [BUTTON_BASE, BUTTON_VARIANTS[opts.variant ?? "default"], BUTTON_SIZES[opts.size ?? "default"], opts.class]
    .filter(Boolean)
    .join(" ");
}

type BadgeVariant = "default" | "secondary" | "outline" | "destructive" | "success";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  default: "border-transparent bg-primary text-primary-foreground",
  secondary: "border-transparent bg-secondary text-secondary-foreground",
  outline: "text-foreground",
  destructive: "border-transparent bg-destructive text-white",
  success: "border-transparent bg-emerald-100 text-emerald-800",
};

export function badge(variant: BadgeVariant = "default", extra = ""): string {
  return `inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${BADGE_VARIANTS[variant]} ${extra}`.trim();
}

export const card = "rounded-xl border bg-card text-card-foreground shadow-sm";
export const cardInteractive = `${card} transition-shadow hover:shadow-md`;
export const input =
  "flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm";
export const textarea = `${input} h-auto min-h-24`;
export const select = `${input} pr-8`;
export const label = "text-sm font-medium leading-none";
export const container = "container mx-auto px-4";

/** Initials for an avatar fallback ("Tan Wei Ming" -> "TW"). */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return (parts.slice(0, 2).map((p) => p[0]).join("") || "?").toUpperCase();
}
