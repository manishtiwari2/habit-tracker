import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Avatar({
  user,
  size = 36,
  className,
  ring = false,
}: {
  user: User;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold tracking-tight text-white",
        ring && "ring-2 ring-offset-2 ring-offset-background",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `hsl(var(${user.accentVar}))`,
        // @ts-expect-error -- CSS custom property passthrough
        "--tw-ring-color": `hsl(var(${user.accentVar}) / 0.4)`,
      }}
      aria-hidden="true"
    >
      {user.initials}
    </div>
  );
}
