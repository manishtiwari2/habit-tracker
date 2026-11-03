/**
 * Inviting people from outside the app. There is nothing to track: everyone
 * joins the same community, so an invite is just the app's address and a line
 * of context, shared however the person likes.
 */

/** The address people open to join. */
export function inviteUrl(): string {
  return `${window.location.origin}/`;
}

/** The message that goes with the link. */
export function inviteMessage(inviterName: string, url: string = inviteUrl()): string {
  const who = inviterName.trim() || "A friend";
  return `${who} invited you to Project 30, a 30 day challenge to build better habits together. Join here: ${url}`;
}

/** Opens WhatsApp with the message ready to send. */
export function whatsappInviteLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Copies text, falling back to a hidden text box where the clipboard API is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand("copy");
      box.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Uses the phone's own share sheet when there is one; otherwise copies the
 * message so it can be pasted anywhere.
 */
export async function shareInvite(inviterName: string): Promise<ShareResult> {
  const text = inviteMessage(inviterName);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "Project 30", text, url: inviteUrl() });
      return "shared";
    } catch (err) {
      // Closing the share sheet is not an error.
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    }
  }
  return (await copyText(text)) ? "copied" : "failed";
}
