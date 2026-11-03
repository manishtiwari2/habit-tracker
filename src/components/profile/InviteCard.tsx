import { useState } from "react";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { useCurrentProfile } from "@/lib/store";
import { copyText, inviteMessage, inviteUrl, shareInvite, whatsappInviteLink } from "@/lib/invite";
import { Button } from "@/components/ui/button";

/** Invite someone from outside the app: share sheet, WhatsApp, or copy the link. */
export function InviteCard() {
  const me = useCurrentProfile();
  const [note, setNote] = useState<string | null>(null);

  const flash = (text: string) => {
    setNote(text);
    setTimeout(() => setNote(null), 2500);
  };

  const share = async () => {
    const result = await shareInvite(me.name);
    if (result === "copied") flash("Invite copied. Paste it anywhere.");
    else if (result === "failed") flash("Could not share. Copy the link below instead.");
  };

  const copyLink = async () => flash((await copyText(inviteUrl())) ? "Link copied." : "Could not copy the link.");

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <div className="text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-primary">Invite friends</div>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Know someone who should join? Send them the link. They sign up in about a minute and land in the same community.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void share()}>
          <Share2 /> Share invite
        </Button>
        <Button size="sm" variant="outline" asChild>
          <a href={whatsappInviteLink(inviteMessage(me.name))} target="_blank" rel="noopener noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        </Button>
        <Button size="sm" variant="outline" onClick={() => void copyLink()}>
          <Copy /> Copy link
        </Button>
      </div>

      <div className="break-all rounded-xl bg-secondary px-3 py-2 text-[12.5px] text-muted-foreground">{inviteUrl()}</div>

      {note ? (
        <p role="status" className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary">
          <Check className="size-3.5" /> {note}
        </p>
      ) : null}
    </div>
  );
}
