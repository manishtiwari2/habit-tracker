import { useRef, useState } from "react";
import { Camera, LoaderCircle, Trash2 } from "lucide-react";
import { useApp, useCurrentProfile } from "@/lib/store";
import { toAvatarJpeg } from "@/lib/image";
import { Avatar } from "@/components/common/Avatar";
import { Button } from "@/components/ui/button";

/** Pick, replace or remove your own profile picture. */
export function AvatarEditor() {
  const me = useCurrentProfile();
  const changeAvatar = useApp((s) => s.changeAvatar);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still fires
    if (!file) return;
    void run(async () => changeAvatar(await toAvatarJpeg(file)));
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar user={me} size={88} />
        {busy ? (
          <div className="absolute inset-0 grid place-items-center rounded-full bg-black/60">
            <LoaderCircle className="size-6 animate-spin text-primary" />
          </div>
        ) : null}
      </div>

      <div className="min-w-0 space-y-2">
        <input ref={input} type="file" accept="image/*" className="sr-only" onChange={onPick} aria-label="Choose a profile picture" />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
            <Camera /> {me.avatarUrl ? "Change picture" : "Add a picture"}
          </Button>
          {me.avatarUrl ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => changeAvatar(null))}>
              <Trash2 /> Remove
            </Button>
          ) : null}
        </div>
        <p className="text-[12px] text-muted-foreground">A square photo of your face works best.</p>
        {error ? (
          <p role="alert" className="text-[12.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
