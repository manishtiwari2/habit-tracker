import { useState, useRef } from "react";
import { Camera, Image as ImageIcon, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import type { GalleryPhoto, UserId } from "@/lib/types";
import { useApp } from "@/lib/store";
import { USERS } from "@/lib/seed";
import { timeAgo } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/common/Avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";

/** Client-side image compression helper to convert images to lightweight Base64 data URLs */
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 1200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function Gallery() {
  const photos = useApp((s) => s.data.photos || []);
  const currentUserId = useApp((s) => s.currentUserId);
  const addPhoto = useApp((s) => s.addPhoto);
  const deletePhoto = useApp((s) => s.deletePhoto);

  const [filter, setFilter] = useState<"all" | UserId>("all");
  const [openUpload, setOpenUpload] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryPhoto | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const compressed = await compressImage(file);
      setPreviewUrl(compressed);
    } catch (err) {
      console.error("Failed to process image", err);
    } finally {
      setUploading(false);
    }
  };

  const handleUploadSubmit = async () => {
    if (!previewUrl) return;
    setUploading(true);
    await addPhoto(previewUrl, caption.trim() || undefined);
    setUploading(false);
    setPreviewUrl(null);
    setCaption("");
    setOpenUpload(false);
  };

  const handleDelete = async (photoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to remove this photo?")) {
      await deletePhoto(photoId);
      if (selectedPhoto?.id === photoId) setSelectedPhoto(null);
    }
  };

  const filteredPhotos = photos.filter((p) => filter === "all" || p.userId === filter);
  const manishCount = photos.filter((p) => p.userId === "manish").length;
  const anuradhaCount = photos.filter((p) => p.userId === "anuradha").length;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* ---------------------------------------------------------------- */}
      {/* Header & Upload Action                                            */}
      {/* ---------------------------------------------------------------- */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">Shared Gallery</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Our collection of shared memories, milestones, and daily moments.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpenUpload(true)}>
          <Plus className="size-4" /> Upload photo
        </Button>
      </header>

      {/* ---------------------------------------------------------------- */}
      {/* Filter Tabs                                                      */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setFilter("all")}
          className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-all ${
            filter === "all"
              ? "bg-primary text-primary-foreground font-semibold"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          All Photos ({photos.length})
        </button>

        <button
          onClick={() => setFilter("manish")}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-all ${
            filter === "manish"
              ? "bg-primary text-primary-foreground font-semibold"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="size-2 rounded-full bg-[hsl(var(--u-manish))]" />
          Manish ({manishCount})
        </button>

        <button
          onClick={() => setFilter("anuradha")}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-all ${
            filter === "anuradha"
              ? "bg-primary text-primary-foreground font-semibold"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="size-2 rounded-full bg-[hsl(var(--u-anuradha))]" />
          Anuradha ({anuradhaCount})
        </button>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Photos Grid                                                      */}
      {/* ---------------------------------------------------------------- */}
      {filteredPhotos.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-muted/60 text-muted-foreground">
              <Camera className="size-6" />
            </div>
            <p className="text-sm font-medium text-foreground">No photos uploaded yet</p>
            <p className="max-w-[280px] text-[12.5px] text-muted-foreground">
              Upload your first memory to build your shared album together.
            </p>
            <Button size="sm" className="mt-2" onClick={() => setOpenUpload(true)}>
              <Plus className="size-4" /> Upload photo
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPhotos.map((photo) => {
            const uploader = USERS[photo.userId];
            const isMine = photo.userId === currentUserId;

            return (
              <Card
                key={photo.id}
                onClick={() => setSelectedPhoto(photo)}
                className="group relative cursor-pointer overflow-hidden transition-all hover:border-foreground/20 hover:shadow-md"
              >
                <div className="flex items-center justify-between p-3.5 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar user={uploader} size={28} />
                    <span className="text-[13px] font-medium">{uploader.shortName}</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">{timeAgo(photo.createdAt)}</span>
                </div>

                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted/30">
                  <img
                    src={photo.url}
                    alt={photo.caption || "Shared photo"}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                  {isMine ? (
                    <button
                      onClick={(e) => handleDelete(photo.id, e)}
                      aria-label="Delete photo"
                      className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity hover:bg-destructive group-hover:opacity-100"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  ) : null}
                </div>

                {photo.caption ? (
                  <div className="p-3.5 pt-2.5">
                    <p className="line-clamp-2 text-[13px] leading-snug text-foreground">
                      {photo.caption}
                    </p>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Upload Dialog                                                    */}
      {/* ---------------------------------------------------------------- */}
      <Dialog open={openUpload} onOpenChange={setOpenUpload}>
        <DialogContent className="max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Upload photo</DialogTitle>
            <DialogDescription>
              Share a memory or milestone to your common gallery.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
            />

            {previewUrl ? (
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-muted/40">
                <img src={previewUrl} alt="Preview" className="size-full object-cover" />
                <button
                  onClick={() => setPreviewUrl(null)}
                  className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-black/60 text-white hover:bg-black"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border transition-colors hover:border-primary/50 hover:bg-accent/40 focus-ring"
              >
                {uploading ? (
                  <LoaderCircle className="size-6 animate-spin text-primary" />
                ) : (
                  <>
                    <ImageIcon className="size-8 text-muted-foreground" />
                    <span className="text-[13px] font-medium text-foreground">
                      Click to choose photo
                    </span>
                    <span className="text-[11px] text-muted-foreground">PNG, JPG, WEBP</span>
                  </>
                )}
              </button>
            )}

            <Field label="Caption" hint="Optional description or note.">
              <Textarea
                value={caption}
                placeholder="What was happening here?"
                onChange={(e) => setCaption(e.target.value)}
              />
            </Field>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenUpload(false)}>
              Cancel
            </Button>
            <Button onClick={handleUploadSubmit} disabled={!previewUrl || uploading}>
              {uploading ? <LoaderCircle className="animate-spin" /> : null}
              {uploading ? "Uploading…" : "Post to gallery"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------------------------------- */}
      {/* Lightbox Modal                                                   */}
      {/* ---------------------------------------------------------------- */}
      {selectedPhoto ? (
        <div
          onClick={() => setSelectedPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md animate-fade-up"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-[800px] overflow-hidden rounded-2xl bg-card border border-border shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Avatar user={USERS[selectedPhoto.userId]} size={32} />
                <div>
                  <span className="block text-[13.5px] font-semibold">
                    {USERS[selectedPhoto.userId].name}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {timeAgo(selectedPhoto.createdAt)}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedPhoto(null)}
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex max-h-[70dvh] place-items-center bg-black/90 p-2">
              <img
                src={selectedPhoto.url}
                alt={selectedPhoto.caption || "Full view"}
                className="mx-auto max-h-[65dvh] w-auto object-contain"
              />
            </div>

            {selectedPhoto.caption ? (
              <div className="border-t border-border p-4 bg-card">
                <p className="text-[14px] leading-relaxed text-foreground">
                  {selectedPhoto.caption}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
