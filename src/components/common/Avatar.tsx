import { useEffect, useState } from "react";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A person's picture, or their initials on their colour when they have not added
 * one (or the picture fails to load).
 */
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
  const [broken, setBroken] = useState(false);
  // A new picture deserves a fresh try even if the last one failed.
  useEffect(() => setBroken(false), [user.avatarUrl]);

  // Tailwind reads the ring colour from this CSS custom property.
  const ringStyle = { "--tw-ring-color": `hsl(var(${user.accentVar}) / 0.4)` };
  const ringClass = ring && "ring-2 ring-offset-2 ring-offset-background";

  if (user.avatarUrl && !broken) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={cn("shrink-0 rounded-full object-cover", ringClass, className)}
        style={{ width: size, height: size, ...ringStyle }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-extrabold tracking-tight text-[hsl(var(--background))]",
        ringClass,
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `hsl(var(${user.accentVar}))`,
        ...ringStyle,
      }}
      aria-hidden="true"
    >
      {user.initials}
    </div>
  );
}
