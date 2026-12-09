import type { Deliverable, SprintConfig } from "../types/planner";
import { addDaysIso } from "./scheduler";

export function getDefaultSprintDates(): { sprintStart: string; sprintEnd: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const sprintStart = `${y}-${m}-${d}`;
  const sprintEnd = addDaysIso(sprintStart, 13); // 2-week sprint
  return { sprintStart, sprintEnd };
}

export function buildSampleSyllabusText(sprintStart: string): string {
  const d2 = addDaysIso(sprintStart, 2);
  const d4 = addDaysIso(sprintStart, 4);
  const d6 = addDaysIso(sprintStart, 6);
  const d8 = addDaysIso(sprintStart, 8);
  const d10 = addDaysIso(sprintStart, 10);
  const d13 = addDaysIso(sprintStart, 13);

  return `CS 340: Algorithms & Cognitive Systems — Late-Term Sprint Syllabus
Instructor: Prof. M. Lin

Upcoming Assessments & Deliverables:
1. Lab 4: Shortest-Path Graph Benchmarks — Due ${d2} at 11:59 PM (Weight: 10%). Implement Dijkstra and A* benchmarks and write a 2-page runtime analysis.
2. Reading Response: Bounded Rationality Chapters 6-7 — Due ${d4} at 5:00 PM (Weight: TBD / unconfirmed in grading rubric). Summarize two experimental limitations.
3. Problem Set 5: Dynamic Programming & Memoization — Due ${d6} at 11:59 PM (Weight: 15%). Five proof and recurrence problems.
4. Midterm Exam 2 (In-Class Cumulative) — Date: ${d8} (Weight: 25%). Covers graphs, DP, greedy proofs, and amortized analysis.
5. Group Project Milestone 2: Prototype Architecture Doc — Due ${d10} at 11:59 PM (Weight: not yet specified). Submit system diagram and milestone tasks.
6. Final Paper Draft & Peer Review Packet — Due ${d13} at 11:59 PM (Weight: 20%). 6-page empirical evaluation draft.`;
}

export function buildSampleDeliverables(sprintStart: string): Deliverable[] {
  return [
    {
      id: "sample-lab-4",
      title: "Lab 4: Shortest-Path Graph Benchmarks",
      course: "CS 340",
      type: "Lab",
      deadline: addDaysIso(sprintStart, 2),
      deadlineConfidence: "exact",
      gradeWeightPct: 10,
      estimatedMinutes: 150,
      confirmed: true,
      sourceExcerpt: "Implement Dijkstra and A* benchmarks and write a 2-page runtime analysis (10%).",
    },
    {
      id: "sample-reading-6-7",
      title: "Reading Response: Bounded Rationality Ch. 6–7",
      course: "CS 340",
      type: "Reading",
      deadline: addDaysIso(sprintStart, 4),
      deadlineConfidence: "exact",
      gradeWeightPct: null, // Unknown weight
      estimatedMinutes: 90,
      confirmed: true,
      sourceExcerpt: "Weight: TBD / unconfirmed in grading rubric.",
    },
    {
      id: "sample-pset-5",
      title: "Problem Set 5: Dynamic Programming",
      course: "CS 340",
      type: "Assignment",
      deadline: addDaysIso(sprintStart, 6),
      deadlineConfidence: "exact",
      gradeWeightPct: 15,
      estimatedMinutes: 240,
      confirmed: true,
      sourceExcerpt: "Five proof and recurrence problems (15%).",
    },
    {
      id: "sample-midterm-2",
      title: "Midterm Exam 2 (Cumulative)",
      course: "CS 340",
      type: "Exam",
      deadline: addDaysIso(sprintStart, 8),
      deadlineConfidence: "exact",
      gradeWeightPct: 25,
      estimatedMinutes: 360,
      confirmed: true,
      sourceExcerpt: "Covers graphs, DP, greedy proofs, and amortized analysis (25%).",
    },
    {
      id: "sample-proj-m2",
      title: "Group Project Milestone 2: Architecture Doc",
      course: "CS 340",
      type: "Project",
      deadline: addDaysIso(sprintStart, 10),
      deadlineConfidence: "exact",
      gradeWeightPct: null, // Unknown weight
      estimatedMinutes: 210,
      confirmed: true,
      sourceExcerpt: "Weight: not yet specified. Submit system diagram and milestone tasks.",
    },
    {
      id: "sample-final-draft",
      title: "Final Paper Draft & Peer Review Packet",
      course: "CS 340",
      type: "Project",
      deadline: addDaysIso(sprintStart, 13),
      deadlineConfidence: "exact",
      gradeWeightPct: 20,
      estimatedMinutes: 350,
      confirmed: true,
      sourceExcerpt: "6-page empirical evaluation draft (20%).",
    },
  ];
}

export function buildSampleConfig(): SprintConfig {
  const { sprintStart, sprintEnd } = getDefaultSprintDates();
  return {
    sprintStart,
    sprintEnd,
    dailyStudyMinutes: 120,
    blockLengthMinutes: 50,
    restWeekdays: [0], // Sunday rest day
    dayOverrides: {},
  };
}
