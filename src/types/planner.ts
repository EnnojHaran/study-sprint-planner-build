export type DeliverableType =
  | "Assignment"
  | "Exam"
  | "Project"
  | "Lab"
  | "Reading"
  | "Quiz"
  | "Other";

export type DeadlineConfidence = "exact" | "inferred" | "missing";

export interface Deliverable {
  id: string;
  title: string;
  course: string;
  type: DeliverableType;
  deadline: string | null; // ISO YYYY-MM-DD or null if unknown
  deadlineConfidence: DeadlineConfidence;
  gradeWeightPct: number | null; // null means Unknown
  estimatedMinutes: number;
  confirmed: boolean;
  sourceExcerpt?: string;
}

export interface DayOverride {
  capacityMinutes?: number;
  isRestDay?: boolean;
}

export interface StudyBlock {
  id: string;
  deliverableId: string;
  deliverableTitle: string;
  course: string;
  type: DeliverableType;
  date: string; // ISO YYYY-MM-DD
  durationMinutes: number;
  status: "planned" | "completed";
  sequenceIndex: number;
  totalBlocksForDeliverable: number;
  focusLabel: string;
  deadline: string | null;
  gradeWeightPct: number | null;
}

export interface DaySchedule {
  date: string;
  weekdayLabel: string;
  isRestDay: boolean;
  baseCapacityMinutes: number;
  completedMinutes: number;
  plannedMinutes: number;
  remainingCapacityMinutes: number;
  blocks: StudyBlock[];
}

export interface DeliverableAudit {
  deliverableId: string;
  title: string;
  course: string;
  type: DeliverableType;
  deadline: string | null;
  gradeWeightPct: number | null;
  estimatedMinutes: number;
  completedMinutes: number;
  plannedMinutes: number;
  scheduledMinutes: number;
  unscheduledMinutes: number;
  capacityBeforeDeadlineMinutes: number;
  priorityRank: number;
  status: "completed" | "on-track" | "partial" | "unscheduled";
  dueAfterSprint: boolean;
  dueBeforeSprint: boolean;
}

export interface RebalanceChange {
  deliverableId: string;
  title: string;
  summary: string;
  kind: "moved" | "added" | "dropped" | "locked";
}

export interface RebalanceReport {
  timestamp: string;
  reason: string;
  lockedBlockCount: number;
  lockedMinutes: number;
  unchangedPlannedMinutes: number;
  changes: RebalanceChange[];
}

export interface SprintTotals {
  totalDays: number;
  studyDays: number;
  restDays: number;
  totalCapacityMinutes: number;
  totalDemandMinutes: number;
  totalCompletedMinutes: number;
  totalPlannedMinutes: number;
  totalScheduledMinutes: number;
  totalUnscheduledMinutes: number;
}

export interface SprintPlan {
  days: DaySchedule[];
  blocks: StudyBlock[];
  audits: DeliverableAudit[];
  totals: SprintTotals;
  nextAction: StudyBlock | null;
  assumptions: string[];
  rebalanceReport: RebalanceReport | null;
}

export interface SprintConfig {
  sprintStart: string;
  sprintEnd: string;
  dailyStudyMinutes: number;
  blockLengthMinutes: number;
  restWeekdays: number[]; // 0 = Sun .. 6 = Sat
  dayOverrides: Record<string, DayOverride>;
}

export interface MissingInputField {
  key: "syllabusOrDeliverables" | "sprintStart" | "sprintEnd" | "dailyStudyMinutes";
  label: string;
  hint: string;
}
