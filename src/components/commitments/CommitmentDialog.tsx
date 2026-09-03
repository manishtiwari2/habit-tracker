import { useEffect, useState } from "react";
import type { CommitmentCategory, PersonalCommitment } from "@/lib/typesCommitments";
import { CATEGORY_INFO, useCommitments } from "@/lib/commitmentsStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface CommitmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commitment?: PersonalCommitment;
}

export function CommitmentDialog({ open, onOpenChange, commitment }: CommitmentDialogProps) {
  const saveCommitment = useCommitments((s) => s.saveCommitment);
  const deleteCommitment = useCommitments((s) => s.deleteCommitment);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CommitmentCategory>("boundaries");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (commitment) {
      setName(commitment.name);
      setDescription(commitment.description);
      setCategory(commitment.category);
    } else {
      setName("");
      setDescription("");
      setCategory("boundaries");
    }
    setConfirmDelete(false);
  }, [commitment, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    saveCommitment({
      id: commitment?.id,
      name: name.trim(),
      description: description.trim(),
      category,
      active: commitment ? commitment.active : true,
    });
    onOpenChange(false);
  };

  const handleDelete = () => {
    if (commitment?.id) {
      deleteCommitment(commitment.id);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>🔒</span>
            {commitment ? "Edit Personal Commitment" : "New Personal Commitment"}
          </DialogTitle>
          <DialogDescription>
            Personal commitments remain strictly private to your account only.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-foreground">
              Commitment / Habit Name <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Pause before responding when angry"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus-ring"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-foreground">Category</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(Object.keys(CATEGORY_INFO) as CommitmentCategory[]).map((cat) => {
                const info = CATEGORY_INFO[cat];
                const isSelected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border/70 hover:bg-accent/50"
                    }`}
                  >
                    <span className="text-[18px]">{info.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-bold text-foreground line-clamp-1">
                        {info.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[12.5px] font-semibold text-foreground">
              Description & Specific Guidelines
            </label>
            <textarea
              rows={3}
              placeholder="Describe the trigger, boundary, or concrete action to maintain..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus-ring"
            />
          </div>

          <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-2">
            {commitment ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-destructive font-medium">Delete commitment?</span>
                  <Button type="button" variant="destructive" size="sm" onClick={handleDelete}>
                    Confirm
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </Button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                {commitment ? "Save Changes" : "Create Commitment"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
