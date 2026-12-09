import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { DeliverableAudit, SprintTotals } from "../types/planner";
import { formatMinutesAsDuration, formatShortDate } from "../lib/scheduler";

interface OverloadAuditProps {
  audits: DeliverableAudit[];
  totals: SprintTotals;
}

export function OverloadAudit({ audits, totals }: OverloadAuditProps) {
  const hasOverload = totals.totalUnscheduledMinutes > 0;

  return (
    <section
      id="overload-audit"
      aria-labelledby="overload-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="overload-heading" className="text-base font-semibold text-slate-900">
            3. Deadline Capacity &amp; Overload Summary
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Compares required effort against available study minutes before each deadline.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          {audits.length === 0 ? (
            <span className="text-slate-500">No confirmed deliverables</span>
          ) : hasOverload ? (
            <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {totals.totalUnscheduledMinutes} min unscheduled overload
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>All confirmed work fits within sprint capacity</span>
            </span>
          )}
        </div>
      </div>

      {/* Total Minute Accounting Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-600">Sprint Study Capacity</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {totals.totalCapacityMinutes}m
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {totals.studyDays} study days · {formatMinutesAsDuration(totals.totalCapacityMinutes)}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-600">Confirmed Workload</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {totals.totalDemandMinutes}m
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {formatMinutesAsDuration(totals.totalDemandMinutes)} total needed
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-600">Scheduled Minutes</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-blue-800">
            {totals.totalScheduledMinutes}m
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {totals.totalCompletedMinutes}m locked · {totals.totalPlannedMinutes}m planned
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-xs text-slate-600">Unscheduled Overload</div>
          <div
            className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
              hasOverload ? "text-red-700" : "text-emerald-700"
            }`}
          >
            {totals.totalUnscheduledMinutes}m
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {hasOverload
              ? `${formatMinutesAsDuration(totals.totalUnscheduledMinutes)} cannot fit`
              : "0m shortfall"}
          </div>
        </div>
      </div>

      {/* Per-Deliverable Breakdown */}
      {audits.length > 0 && (
        <div className="divide-y divide-slate-200">
          {audits.map((audit) => {
            const total = Math.max(1, audit.estimatedMinutes);
            const completedPct = Math.min(100, (audit.completedMinutes / total) * 100);
            const plannedPct = Math.min(
              100 - completedPct,
              (audit.plannedMinutes / total) * 100
            );
            const unscheduledPct = Math.max(0, 100 - completedPct - plannedPct);

            return (
              <div key={audit.deliverableId} className="px-5 py-3.5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      #{audit.priorityRank}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {audit.title}
                    </span>
                    <span className="text-xs text-slate-500">
                      {audit.course} · Weight:{" "}
                      {audit.gradeWeightPct !== null ? `${audit.gradeWeightPct}%` : "Unknown"} ·
                      Due {formatShortDate(audit.deadline)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                    <span className="text-slate-700">
                      Scheduled {audit.scheduledMinutes}m / {audit.estimatedMinutes}m
                    </span>
                    {audit.unscheduledMinutes > 0 && (
                      <span className="text-red-700 font-semibold">
                        Unscheduled {audit.unscheduledMinutes}m
                      </span>
                    )}
                  </div>
                </div>

                {/* Proportional Minute Bar */}
                <div
                  className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden flex"
                  aria-hidden="true"
                >
                  {completedPct > 0 && (
                    <div
                      className="bg-emerald-600 h-full"
                      style={{ width: `${completedPct}%` }}
                    />
                  )}
                  {plannedPct > 0 && (
                    <div
                      className="bg-blue-700 h-full"
                      style={{ width: `${plannedPct}%` }}
                    />
                  )}
                  {unscheduledPct > 0 && (
                    <div
                      className="bg-red-600 h-full"
                      style={{ width: `${unscheduledPct}%` }}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="tabular-nums">
                    Sprint capacity before deadline: {audit.capacityBeforeDeadlineMinutes}m
                    {audit.dueAfterSprint ? " (due after sprint ends)" : ""}
                    {audit.dueBeforeSprint ? " (deadline is before sprint start)" : ""}
                  </span>
                  {audit.unscheduledMinutes > 0 && (
                    <span className="text-red-700">
                      Overload: add {audit.unscheduledMinutes}m capacity before{" "}
                      {formatShortDate(audit.deadline)} or trim effort
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
