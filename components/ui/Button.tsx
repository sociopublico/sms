import Link from "next/link";
import { forwardRef } from "react";
import { buttonClassName, type ButtonVariant as KitVariant } from "@sociopublico/ui-interna";

const VARIANTS = {
  primary: "primary",
  ink: "primary",
  ghost: "secondary",
  danger: "danger",
} as const satisfies Record<string, KitVariant>;

type Variant = keyof typeof VARIANTS;

export function buttonClass(variant: Variant = "ink", className = "") {
  return buttonClassName(VARIANTS[variant], className);
}

type Common = {
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
};

type ButtonAsButton = Common &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
  };

type ButtonAsLink = Common &
  Omit<React.ComponentProps<typeof Link>, "className" | "children"> & {
    href: string;
  };

export const Button = forwardRef<HTMLButtonElement, ButtonAsButton | ButtonAsLink>(
  function Button(props, ref) {
    const { variant = "ink", className = "", children, ...rest } = props;
    const classes = buttonClass(variant, className);

    if ("href" in rest && rest.href) {
      const { href, ...linkRest } = rest;
      return (
        <Link href={href} className={classes} {...linkRest}>
          {children}
        </Link>
      );
    }

    return (
      <button ref={ref} className={classes} {...(rest as ButtonAsButton)}>
        {children}
      </button>
    );
  },
);
