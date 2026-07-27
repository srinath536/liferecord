import { clsx } from "clsx";
import { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "outline" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
  icon?: ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white hover:bg-primary-dark shadow-sm",
  outline:
    "border-2 border-primary bg-white text-primary hover:bg-primary-muted",
  ghost:
    "border border-slate-300 bg-white text-slate-700 hover:border-primary hover:text-primary",
};

export default function Button({
  variant = "primary",
  children,
  icon,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold transition-colors",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
      {icon}
    </button>
  );
}
