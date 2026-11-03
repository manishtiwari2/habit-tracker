import type { UserId } from "./types";

export type CommitmentCategory = "boundaries" | "emotional" | "routine" | "growth";

export type CommitmentStatus = "followed" | "partial" | "failed";

export interface PersonalCommitment {
  id: string;
  userId: UserId;
  name: string;
  description: string;
  category: CommitmentCategory;
  active: boolean;
  createdAt: string;
}

export interface CommitmentLog {
  id: string;
  commitmentId: string;
  date: string; // YYYY-MM-DD
  status: CommitmentStatus;
  note?: string;
  failureReason?: string;
  improvementAction?: string;
  createdAt: string;
}

export interface ReflectionAnswers {
  boundaries?: boolean | null;
  emotional?: boolean | null;
  proud?: boolean | null;
  routine?: boolean | null;
  commitmentsBroke?: boolean | null;
  trigger?: string;
  improvementTomorrow?: string;
}

export interface DailyReflection {
  id: string;
  date: string; // YYYY-MM-DD
  answers: ReflectionAnswers;
  createdAt: string;
}
