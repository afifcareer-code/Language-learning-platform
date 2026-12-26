import type { ComponentProps } from "react";
import { cn } from "@/shared/cn";

/** A table that scrolls sideways inside its card on small screens instead of widening the page. */
export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className="relative -mx-5 overflow-x-auto px-5 md:-mx-6 md:px-6">
      <table className={cn("w-full text-left text-sm", className)} {...props} />
    </div>
  );
}

export function Th({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "border-b border-line py-2 pr-6 font-medium whitespace-nowrap text-muted last:pr-0",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("border-b border-line py-3 pr-6 align-top last:pr-0", className)} {...props} />;
}
