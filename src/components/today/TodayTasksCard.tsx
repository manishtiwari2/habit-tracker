import { useState, useEffect } from "react";
import { Check, Plus, Trash2, ListTodo, Sparkles } from "lucide-react";
import { Card, CardContent, CardLabel } from "@/components/ui/card";
import { todayISO } from "@/lib/date";
import type { UserId } from "@/lib/types";

interface TaskItem {
  id: string;
  text: string;
  completed: boolean;
}

export function TodayTasksCard({ userId }: { userId: UserId }) {
  const today = todayISO();
  const storageKey = `habit_os_tasks_${userId}_${today}`;

  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      /* ignore */
    }
    return [
      { id: "t1", text: "Plan top 3 priorities for tomorrow", completed: false },
      { id: "t2", text: "Write 3 things in self-gratitude journal", completed: false },
    ];
  });

  const [input, setInput] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(tasks));
    } catch {
      /* ignore */
    }
  }, [tasks, storageKey]);

  const addTask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) return;
    const newTask: TaskItem = {
      id: `task_${Date.now()}`,
      text: input.trim(),
      completed: false,
    };
    setTasks((prev) => [...prev, newTask]);
    setInput("");
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const doneCount = tasks.filter((t) => t.completed).length;

  return (
    <Card className="animate-fade-up">
      <CardContent className="space-y-3.5 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListTodo className="size-4 text-primary" />
            <CardLabel>Today's Action Items & To-Dos</CardLabel>
          </div>
          {tasks.length > 0 ? (
            <span className="text-[12px] font-semibold text-muted-foreground tnum">
              {doneCount}/{tasks.length} done
            </span>
          ) : null}
        </div>

        {/* Input box */}
        <form onSubmit={addTask} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add a quick task for today..."
            className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-[13px] placeholder:text-muted-foreground/60 focus-ring"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="size-4" /> Add
          </button>
        </form>

        {/* Task items list */}
        {tasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-6 text-center">
            <Sparkles className="mx-auto size-5 text-muted-foreground/40" />
            <p className="mt-1.5 text-[12.5px] text-muted-foreground">
              No extra tasks added for today. Add one above!
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 pt-1">
            {tasks.map((task) => (
              <div
                key={task.id}
                className={`group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-all ${
                  task.completed
                    ? "border-border/40 bg-muted/30"
                    : "border-border/80 bg-card hover:border-border"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  className="flex flex-1 items-center gap-3 text-left"
                >
                  <div
                    className={`grid size-5 shrink-0 place-items-center rounded-lg border transition-all ${
                      task.completed
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {task.completed ? <Check className="size-3.5 stroke-[3]" /> : null}
                  </div>
                  <span
                    className={`text-[13.5px] leading-snug transition-all ${
                      task.completed
                        ? "line-through text-muted-foreground"
                        : "font-medium text-foreground"
                    }`}
                  >
                    {task.text}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => deleteTask(task.id)}
                  className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1"
                  aria-label="Delete task"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
