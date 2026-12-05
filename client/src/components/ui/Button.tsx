import type { ComponentProps } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  arrow?: boolean;
};

const VARIANTS = {
  primary: "bg-sky text-navy hover:shadow-[0_10px_24px_rgb(60_120_200/0.35)]",
  secondary: "border border-navy text-navy hover:bg-navy hover:text-ice",
  danger: "bg-error text-white hover:opacity-90",
};

export default function Button({
  variant = "primary",
  loading = false,
  arrow = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`group inline-flex h-13 items-center justify-center gap-2 rounded-full px-6 font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {loading && (
        <Loader2 size={18} className="animate-spin" aria-hidden="true" />
      )}
      {children}
      {arrow && !loading && (
        <ArrowRight
          size={18}
          aria-hidden="true"
          className="transition-transform group-hover:translate-x-1"
        />
      )}
    </button>
  );
}
