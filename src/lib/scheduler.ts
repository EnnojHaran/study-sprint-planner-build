import type {
  DaySchedule,
  Deliverable,
  DeliverableAudit,
  DeliverableType,
  MissingInputField,
  RebalanceChange,
  RebalanceReport,
  SprintConfig,
  SprintPlan,
  StudyBlock,
} from "../types/planner";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function getWeekdayUtc(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

export function formatShortDate(iso: string | null): string {
  if (!iso || !isValidIsoDate(iso)) return "No deadline";
  const d = new Date(`${iso}T00:00:00Z`);
  return `${WEEKDAY_SHORT[d.getUTCDay()]}, ${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function formatMinutesAsDuration(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function enumerateDates(startIso: string, endIso: string): string[] {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso) || startIso > endIso) {
    return [];
  }
  const dates: string[] = [];
  let current = startIso;
  let guard = 0;
  while (current <= endIso && guard < 45) {
    dates.push(current);
    current = addDaysIso(current, 1);
    guard++;
  }
  return dates;
}

export function findMissingRequiredInputs(params: {
  mode: "extract" | "schedule";
  syllabusText: string;
  deliverablesCount: number;
  config: SprintConfig;
}): MissingInputField[] {
  const missing: MissingInputField[] = [];
  const { mode, syllabusText, deliverablesCount, config } = params;

  if (mode === "extract" && syllabusText.trim().length === 0) {
    missing.push({
      key: "syllabusOrDeliverables",
      label: "Syllabus text",
      hint: "Paste your course syllabus, assignment list, or exam schedule.",
    });
  } else if (mode === "schedule" && deliverablesCount === 0 && syllabusText.trim().length === 0) {
    missing.push({
      key: "syllabusOrDeliverables",
      label: "Syllabus text or deliverables",
      hint: "Paste syllabus text to extract items, or add at least one deliverable manually.",
    });
  }

  if (!isValidIsoDate(config.sprintStart)) {
    missing.push({
      key: "sprintStart",
      label: "Sprint start date",
      hint: "Select the first day of your 1- or 2-week study sprint.",
    });
  }

  if (
    !isValidIsoDate(config.sprintEnd) ||
    (isValidIsoDate(config.sprintStart) && config.sprintEnd < config.sprintStart)
  ) {
    missing.push({
      key: "sprintEnd",
      label: "Sprint end date",
      hint: "Select an end date on or after your sprint start date.",
    });
  }

  if (!Number.isFinite(config.dailyStudyMinutes) || config.dailyStudyMinutes <= 0) {
    missing.push({
      key: "dailyStudyMinutes",
      label: "Daily available study minutes",
      hint: "Enter how many minutes per study day you can commit (e.g., 120 min).",
    });
  }

  return missing;
}

function getFocusLabel(type: DeliverableType, index: number, total: number): string {
  const progress = total <= 1 ? 1 : index / (total - 1);
  switch (type) {
    case "Exam":
    case "Quiz":
      if (total === 1) return "Core concepts & practice recall";
      if (progress < 0.34) return "Topic review & summary sheets";
      if (progress < 0.75) return "Timed practice problems";
      return "Weak-spot drill & final check";
    case "Project":
      if (total === 1) return "Scope, build & final polish";
      if (progress < 0.34) return "Scope breakdown & research";
      if (progress < 0.75) return "Core drafting / implementation";
      return "Integration, testing & review";
    case "Lab":
      if (total === 1) return "Procedure, analysis & write-up";
      if (progress < 0.5) return "Setup & core execution";
      return "Data analysis & lab write-up";
    case "Reading":
      if (total === 1) return "Active reading & key takeaways";
      if (progress < 0.6) return "Annotated reading pass";
      return "Concept synthesis & notes";
    default:
      if (total === 1) return "Complete task & submission check";
      if (progress < 0.34) return "Breakdown & first pass";
      if (progress < 0.75) return "Main problem solving / drafting";
      return "Verification & submission polish";
  }
}

export function sortDeliverablesDeterministically(
  items: Deliverable[]
): Deliverable[] {
  return [...items].sort((a, b) => {
    const aDeadline = a.deadline ?? "9999-12-31";
    const bDeadline = b.deadline ?? "9999-12-31";
    if (aDeadline !== bDeadline) {
      return aDeadline.localeCompare(bDeadline);
    }

    // Same deadline: prioritize known grade weight when both or either has weight;
    // when weight is unavailable, prioritize larger known workload (estimatedMinutes).
    const aHasWeight = a.gradeWeightPct !== null;
    const bHasWeight = b.gradeWeightPct !== null;
    if (aHasWeight && bHasWeight && a.gradeWeightPct !== b.gradeWeightPct) {
      return (b.gradeWeightPct ?? 0) - (a.gradeWeightPct ?? 0);
    }
    if (aHasWeight !== bHasWeight) {
      return aHasWeight ? -1 : 1;
    }

    if (a.estimatedMinutes !== b.estimatedMinutes) {
      return b.estimatedMinutes - a.estimatedMinutes;
    }

    const titleCmp = a.title.localeCompare(b.title);
    if (titleCmp !== 0) return titleCmp;
    return a.id.localeCompare(b.id);
  });
}

function buildRebalanceReport(
  previousBlocks: StudyBlock[],
  nextBlocks: StudyBlock[],
  deliverablesById: Map<string, Deliverable>,
  reason: string
): RebalanceReport {
  const lockedBlocks = nextBlocks.filter((b) => b.status === "completed");
  const lockedMinutes = lockedBlocks.reduce((sum, b) => sum + b.durationMinutes, 0);

  const prevPlanned = previousBlocks.filter((b) => b.status === "planned");
  const nextPlanned = nextBlocks.filter((b) => b.status === "planned");

  const prevByDelivDate = new Map<string, Map<string, number>>();
  for (const b of prevPlanned) {
    if (!prevByDelivDate.has(b.deliverableId)) {
      prevByDelivDate.set(b.deliverableId, new Map());
    }
    const dayMap = prevByDelivDate.get(b.deliverableId)!;
    dayMap.set(b.date, (dayMap.get(b.date) ?? 0) + b.durationMinutes);
  }

  const nextByDelivDate = new Map<string, Map<string, number>>();
  for (const b of nextPlanned) {
    if (!nextByDelivDate.has(b.deliverableId)) {
      nextByDelivDate.set(b.deliverableId, new Map());
    }
    const dayMap = nextByDelivDate.get(b.deliverableId)!;
    dayMap.set(b.date, (dayMap.get(b.date) ?? 0) + b.durationMinutes);
  }

  let unchangedPlannedMinutes = 0;
  const allDelivIds = new Set([...prevByDelivDate.keys(), ...nextByDelivDate.keys()]);
  const changes: RebalanceChange[] = [];

  for (const delivId of allDelivIds) {
    const prevDays = prevByDelivDate.get(delivId) ?? new Map<string, number>();
    const nextDays = nextByDelivDate.get(delivId) ?? new Map<string, number>();
    const allDates = new Set([...prevDays.keys(), ...nextDays.keys()]);

    let prevTotal = 0;
    let nextTotal = 0;
    const removedFrom: string[] = [];
    const addedTo: string[] = [];

    for (const date of [...allDates].sort()) {
      const p = prevDays.get(date) ?? 0;
      const n = nextDays.get(date) ?? 0;
      prevTotal += p;
      nextTotal += n;
      unchangedPlannedMinutes += Math.min(p, n);

      if (p > n) {
        removedFrom.push(`${formatShortDate(date)} (-${p - n}m)`);
      } else if (n > p) {
        addedTo.push(`${formatShortDate(date)} (+${n - p}m)`);
      }
    }

    if (removedFrom.length > 0 || addedTo.length > 0) {
      const title = deliverablesById.get(delivId)?.title ?? "Deliverable";
      if (removedFrom.length > 0 && addedTo.length > 0) {
        changes.push({
          deliverableId: delivId,
          title,
          kind: "moved",
          summary: `Shifted unfinished work from ${removedFrom.join(", ")} to ${addedTo.join(", ")}.`,
        });
      } else if (addedTo.length > 0) {
        changes.push({
          deliverableId: delivId,
          title,
          kind: "added",
          summary: `Scheduled +${nextTotal - prevTotal}m on ${addedTo.join(", ")}.`,
        });
      } else {
        changes.push({
          deliverableId: delivId,
          title,
          kind: "dropped",
          summary: `Removed ${prevTotal - nextTotal}m from ${removedFrom.join(", ")} (completed, trimmed, or unscheduled due to capacity).`,
        });
      }
    }
  }

  return {
    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    reason,
    lockedBlockCount: lockedBlocks.length,
    lockedMinutes,
    unchangedPlannedMinutes,
    changes,
  };
}

export function buildDeterministicSprintPlan(params: {
  config: SprintConfig;
  deliverables: Deliverable[];
  existingBlocks: StudyBlock[];
  parserAssumptions?: string[];
  rebalanceReason?: string;
}): SprintPlan {
  const { config, deliverables, existingBlocks, parserAssumptions = [], rebalanceReason } = params;
  const dates = enumerateDates(config.sprintStart, config.sprintEnd);
  const blockLen = Math.max(15, Math.round(config.blockLengthMinutes || 50));

  const deliverablesById = new Map<string, Deliverable>(
    deliverables.map((d) => [d.id, d])
  );

  // Build initial day capacities
  const dayMeta = new Map<
    string,
    {
      date: string;
      weekdayLabel: string;
      isRestDay: boolean;
      baseCapacityMinutes: number;
      remainingCapacityMinutes: number;
      completedMinutes: number;
      blocks: StudyBlock[];
    }
  >();

  for (const date of dates) {
    const weekday = getWeekdayUtc(date);
    const override = config.dayOverrides[date];
    const isRestDay = override?.isRestDay ?? config.restWeekdays.includes(weekday);
    const baseCapacity = isRestDay
      ? 0
      : Math.max(0, Math.round(override?.capacityMinutes ?? config.dailyStudyMinutes));

    dayMeta.set(date, {
      date,
      weekdayLabel: WEEKDAY_SHORT[weekday],
      isRestDay,
      baseCapacityMinutes: baseCapacity,
      remainingCapacityMinutes: baseCapacity,
      completedMinutes: 0,
      blocks: [],
    });
  }

  // 1. Preserve & lock all completed blocks belonging to active deliverables
  const lockedCompletedBlocks: StudyBlock[] = [];
  const completedMinutesByDeliverable = new Map<string, number>();
  const completedCountByDeliverable = new Map<string, number>();
  const usedBlockIds = new Set<string>();

  for (const block of existingBlocks) {
    if (block.status !== "completed") continue;
    const deliv = deliverablesById.get(block.deliverableId);
    if (!deliv) continue;

    const lockedBlock: StudyBlock = {
      ...block,
      deliverableTitle: deliv.title,
      course: deliv.course,
      type: deliv.type,
      deadline: deliv.deadline,
      gradeWeightPct: deliv.gradeWeightPct,
    };

    usedBlockIds.add(lockedBlock.id);
    lockedCompletedBlocks.push(lockedBlock);
    completedMinutesByDeliverable.set(
      deliv.id,
      (completedMinutesByDeliverable.get(deliv.id) ?? 0) + lockedBlock.durationMinutes
    );
    completedCountByDeliverable.set(
      deliv.id,
      (completedCountByDeliverable.get(deliv.id) ?? 0) + 1
    );

    const dm = dayMeta.get(lockedBlock.date);
    if (dm) {
      dm.blocks.push(lockedBlock);
      dm.completedMinutes += lockedBlock.durationMinutes;
      dm.remainingCapacityMinutes = Math.max(
        0,
        dm.remainingCapacityMinutes - lockedBlock.durationMinutes
      );
    }
  }

  // 2. Filter confirmed deliverables and sort deterministically (EDF + weight/workload)
  const confirmedDeliverables = sortDeliverablesDeterministically(
    deliverables.filter((d) => d.confirmed)
  );

  // 3. Allocate unfinished minutes before each deadline chronologically
  const plannedBlocks: StudyBlock[] = [];
  const plannedMinutesByDeliverable = new Map<string, number>();

  for (let rank = 0; rank < confirmedDeliverables.length; rank++) {
    const deliv = confirmedDeliverables[rank];
    const alreadyCompleted = completedMinutesByDeliverable.get(deliv.id) ?? 0;
    const completedBlockCount = completedCountByDeliverable.get(deliv.id) ?? 0;
    let remainingNeeded = Math.max(0, Math.round(deliv.estimatedMinutes) - alreadyCompleted);

    if (remainingNeeded <= 0) {
      plannedMinutesByDeliverable.set(deliv.id, 0);
      continue;
    }

    const perDayAllocations: Array<{ date: string; minutes: number }> = [];

    for (const date of dates) {
      if (remainingNeeded <= 0) break;
      if (deliv.deadline !== null && date > deliv.deadline) {
        break;
      }
      const dm = dayMeta.get(date)!;
      if (dm.remainingCapacityMinutes <= 0) continue;

      const take = Math.min(remainingNeeded, dm.remainingCapacityMinutes);
      if (take > 0) {
        perDayAllocations.push({ date, minutes: take });
        dm.remainingCapacityMinutes -= take;
        remainingNeeded -= take;
      }
    }

    // Split allocations into specific study blocks
    const rawNewBlocks: Array<{ date: string; duration: number }> = [];
    for (const alloc of perDayAllocations) {
      let left = alloc.minutes;
      while (left > 0) {
        const chunk = left > blockLen ? blockLen : left;
        rawNewBlocks.push({ date: alloc.date, duration: chunk });
        left -= chunk;
      }
    }

    const totalNewForDeliv = rawNewBlocks.length;
    const totalAllForDeliv = completedBlockCount + totalNewForDeliv;
    let totalPlannedForDeliv = 0;

    rawNewBlocks.forEach((item, idx) => {
      totalPlannedForDeliv += item.duration;
      const overallIdx = completedBlockCount + idx;
      let suffix = idx + 1;
      let candidateId = `blk-${deliv.id}-${item.date}-${suffix}`;
      while (usedBlockIds.has(candidateId)) {
        suffix++;
        candidateId = `blk-${deliv.id}-${item.date}-${suffix}`;
      }
      usedBlockIds.add(candidateId);

      const block: StudyBlock = {
        id: candidateId,
        deliverableId: deliv.id,
        deliverableTitle: deliv.title,
        course: deliv.course,
        type: deliv.type,
        date: item.date,
        durationMinutes: item.duration,
        status: "planned",
        sequenceIndex: overallIdx + 1,
        totalBlocksForDeliverable: totalAllForDeliv,
        focusLabel: getFocusLabel(deliv.type, overallIdx, totalAllForDeliv),
        deadline: deliv.deadline,
        gradeWeightPct: deliv.gradeWeightPct,
      };
      plannedBlocks.push(block);
      dayMeta.get(item.date)?.blocks.push(block);
    });

    plannedMinutesByDeliverable.set(deliv.id, totalPlannedForDeliv);
  }

  // 4. Assemble DaySchedule[]
  const days: DaySchedule[] = dates.map((date) => {
    const dm = dayMeta.get(date)!;
    const plannedMinutes = dm.blocks
      .filter((b) => b.status === "planned")
      .reduce((s, b) => s + b.durationMinutes, 0);
    return {
      date: dm.date,
      weekdayLabel: dm.weekdayLabel,
      isRestDay: dm.isRestDay,
      baseCapacityMinutes: dm.baseCapacityMinutes,
      completedMinutes: dm.completedMinutes,
      plannedMinutes,
      remainingCapacityMinutes: dm.remainingCapacityMinutes,
      blocks: dm.blocks,
    };
  });

  // 5. Build DeliverableAudit[] for overload comparison before each deadline
  const audits: DeliverableAudit[] = confirmedDeliverables.map((deliv, idx) => {
    const completedMinutes = completedMinutesByDeliverable.get(deliv.id) ?? 0;
    const plannedMinutes = plannedMinutesByDeliverable.get(deliv.id) ?? 0;
    const scheduledMinutes = completedMinutes + plannedMinutes;
    const unscheduledMinutes = Math.max(0, Math.round(deliv.estimatedMinutes) - scheduledMinutes);

    const capacityBeforeDeadlineMinutes = dates.reduce((sum, date) => {
      if (deliv.deadline !== null && date > deliv.deadline) return sum;
      return sum + (dayMeta.get(date)?.baseCapacityMinutes ?? 0);
    }, 0);

    let status: DeliverableAudit["status"] = "on-track";
    if (completedMinutes >= deliv.estimatedMinutes && deliv.estimatedMinutes > 0) {
      status = "completed";
    } else if (unscheduledMinutes === 0) {
      status = "on-track";
    } else if (scheduledMinutes > 0) {
      status = "partial";
    } else {
      status = "unscheduled";
    }

    return {
      deliverableId: deliv.id,
      title: deliv.title,
      course: deliv.course,
      type: deliv.type,
      deadline: deliv.deadline,
      gradeWeightPct: deliv.gradeWeightPct,
      estimatedMinutes: Math.round(deliv.estimatedMinutes),
      completedMinutes,
      plannedMinutes,
      scheduledMinutes,
      unscheduledMinutes,
      capacityBeforeDeadlineMinutes,
      priorityRank: idx + 1,
      status,
      dueAfterSprint: Boolean(
        deliv.deadline && isValidIsoDate(config.sprintEnd) && deliv.deadline > config.sprintEnd
      ),
      dueBeforeSprint: Boolean(
        deliv.deadline && isValidIsoDate(config.sprintStart) && deliv.deadline < config.sprintStart
      ),
    };
  });

  // 6. Totals
  const totalCapacityMinutes = days.reduce((s, d) => s + d.baseCapacityMinutes, 0);
  const totalDemandMinutes = audits.reduce((s, a) => s + a.estimatedMinutes, 0);
  const totalCompletedMinutes = audits.reduce((s, a) => s + a.completedMinutes, 0);
  const totalPlannedMinutes = audits.reduce((s, a) => s + a.plannedMinutes, 0);
  const totalScheduledMinutes = totalCompletedMinutes + totalPlannedMinutes;
  const totalUnscheduledMinutes = audits.reduce((s, a) => s + a.unscheduledMinutes, 0);

  const allBlocks = [...lockedCompletedBlocks, ...plannedBlocks].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.status !== b.status) return a.status === "completed" ? -1 : 1;
    return a.sequenceIndex - b.sequenceIndex;
  });

  // 7. Next Study Action (first planned block chronologically)
  const nextAction =
    allBlocks.find((b) => b.status === "planned") ?? null;

  // 8. Assumptions
  const restNames = config.restWeekdays.map((w) => WEEKDAY_SHORT[w]).join(", ");
  const unknownWeightCount = confirmedDeliverables.filter((d) => d.gradeWeightPct === null).length;
  const missingDeadlineCount = confirmedDeliverables.filter((d) => d.deadline === null).length;
  const unconfirmedCount = deliverables.filter((d) => !d.confirmed).length;

  const assumptions: string[] = [
    `Sprint window covers ${dates.length} days (${formatShortDate(config.sprintStart)} to ${formatShortDate(config.sprintEnd)}) with ${config.dailyStudyMinutes} min/day default capacity and ${blockLen}-min study blocks.`,
    config.restWeekdays.length > 0
      ? `Scheduled rest days (${restNames}) have 0 min capacity unless individually overridden.`
      : "No recurring weekly rest days are set; all sprint days are available for study.",
    "Priority order uses Earliest Deadline First, then higher known grade weight, then larger workload when weight is unknown.",
  ];

  if (unknownWeightCount > 0) {
    assumptions.push(
      `${unknownWeightCount} deliverable${unknownWeightCount > 1 ? "s have" : " has"} an unknown grade weight and ${unknownWeightCount > 1 ? "are" : "is"} prioritized by deadline and estimated effort.`
    );
  }
  if (missingDeadlineCount > 0) {
    assumptions.push(
      `${missingDeadlineCount} deliverable${missingDeadlineCount > 1 ? "s lack" : " lacks"} a deadline and ${missingDeadlineCount > 1 ? "are" : "is"} scheduled after dated deadlines.`
    );
  }
  if (unconfirmedCount > 0) {
    assumptions.push(
      `${unconfirmedCount} unconfirmed item${unconfirmedCount > 1 ? "s are" : " is"} excluded from the sprint until confirmed.`
    );
  }
  for (const note of parserAssumptions) {
    if (!assumptions.includes(note)) {
      assumptions.push(note);
    }
  }

  // 9. Rebalance Report
  const rebalanceReport = rebalanceReason
    ? buildRebalanceReport(existingBlocks, allBlocks, deliverablesById, rebalanceReason)
    : null;

  return {
    days,
    blocks: allBlocks,
    audits,
    totals: {
      totalDays: days.length,
      studyDays: days.filter((d) => !d.isRestDay).length,
      restDays: days.filter((d) => d.isRestDay).length,
      totalCapacityMinutes,
      totalDemandMinutes,
      totalCompletedMinutes,
      totalPlannedMinutes,
      totalScheduledMinutes,
      totalUnscheduledMinutes,
    },
    nextAction,
    assumptions,
    rebalanceReport,
  };
}
