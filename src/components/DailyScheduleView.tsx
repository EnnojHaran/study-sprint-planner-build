import { ArrowRight, Check, Lock, RefreshCw, RotateCcw } from "lucide-react";
import type { DaySchedule, RebalanceReport, SprintConfig, StudyBlock } from "../types/planner";
import { formatMinutesAsDuration, formatShortDate } from "../lib/scheduler";

interface DailyScheduleViewProps {
  days: DaySchedule[];
  nextAction: StudyBlock | null;
  config: SprintConfig;
  rebalanceReport: RebalanceReport | null;
  onToggleBlockComplete: (blockId: string) => void;
  onOverrideDayCapacity: (date: string, capacityMinutes: number | undefined) => void;
  onToggleDayRest: (date: string, currentIsRest: boolean) => void;
  onRebalance: (reason: string) => void;
  onResetDayOverrides: () => void;
}

export function DailyScheduleView({
  days,
  nextAction,
  config,
  rebalanceReport,
  onToggleBlockComplete,
  onOverrideDayCapacity,
  onToggleDayRest,
  onRebalance,
  onResetDayOverrides,
}: DailyScheduleViewProps) {
  const hasDayOverrides = Object.keys(config.dayOverrides).length > 0;
  const totalBlocks = days.reduce((s, d) => s + d.blocks.length, 0);

  return (
    <section
      id="daily-schedule"
      aria-labelledby="schedule-heading"
      className="space-y-6"
    >
      {/* Next Study Action Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-blue-700">Next Study Action</div>
            {nextAction ? (
              <>
                <h3 className="text-base font-semibold text-slate-900">
                  {nextAction.deliverableTitle} — {nextAction.focusLabel}
                </h3>
                <p className="text-xs text-slate-600 tabular-nums">
                  {formatShortDate(nextAction.date)} · {nextAction.course} ·{" "}
                  <span className="font-mono font-medium text-slate-900">
                    {nextAction.durationMinutes} min
                  </span>{" "}
                  · Block {nextAction.sequenceIndex} of {nextAction.totalBlocksForDeliverable}
                  {nextAction.deadline
                    ? ` · Due ${formatShortDate(nextAction.deadline)}`
                    : ""}
                </p>
              </>
            ) : totalBlocks > 0 ? (
              <>
                <h3 className="text-base font-semibold text-emerald-800">
                  All scheduled study blocks completed
                </h3>
                <p className="text-xs text-slate-600">
                  Every block in the current sprint is marked complete and locked.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-base font-semibold text-slate-900">
                  Confirm deliverables to generate your next study block
                </h3>
                <p className="text-xs text-slate-600">
                  Once deliverables are confirmed and scheduled, your next action appears here.
                </p>
              </>
            )}
          </div>

          {nextAction && (
            <button
              type="button"
              onClick={() => onToggleBlockComplete(nextAction.id)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Mark Block Complete</span>
            </button>
          )}
        </div>
      </div>

      {/* Daily Schedule Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="schedule-heading" className="text-base font-semibold text-slate-900">
              4. Daily Study Schedule &amp; Rebalance Controls
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Completed blocks lock in place. Adjust any day&apos;s minutes or rest status, then
              rebalance unfinished work into remaining capacity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasDayOverrides && (
              <button
                type="button"
                onClick={onResetDayOverrides}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Day Edits</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRebalance("Manual rebalance of remaining unfinished work")}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rebalance Remaining Plan</span>
            </button>
          </div>
        </div>

        {/* Rebalance Report (What stayed fixed vs what moved) */}
        {rebalanceReport && (
          <div
            role="status"
            aria-live="polite"
            className="px-5 py-4 border-b border-slate-200 bg-slate-50 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900">
                Rebalance Report · {rebalanceReport.reason}
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {rebalanceReport.timestamp}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-slate-800">Stayed Fixed</div>
                <p className="text-slate-600 tabular-nums">
                  {rebalanceReport.lockedBlockCount} completed block
                  {rebalanceReport.lockedBlockCount === 1 ? "" : "s"} locked (
                  {rebalanceReport.lockedMinutes}m) ·{" "}
                  {rebalanceReport.unchangedPlannedMinutes}m of planned blocks unchanged.
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-semibold text-slate-800">Moved or Adjusted</div>
                {rebalanceReport.changes.length === 0 ? (
                  <p className="text-slate-600">
                    No unfinished blocks needed to move for this update.
                  </p>
                ) : (
                  <ul className="space-y-1 text-slate-700">
                    {rebalanceReport.changes.map((chg) => (
                      <li key={chg.deliverableId} className="flex items-start gap-1.5">
                        <ArrowRight
                          className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <span className="font-medium text-slate-900">{chg.title}:</span>{" "}
                          {chg.summary}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Day-by-Day Rows */}
        {days.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-600">
            Select a valid sprint start and end date to view daily capacity and study blocks.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {days.map((day) => {
              const usedMinutes = day.completedMinutes + day.plannedMinutes;
              const override = config.dayOverrides[day.date];
              const hasOverride = override !== undefined;

              return (
                <div
                  key={day.date}
                  className={`px-5 py-4 space-y-3 ${
                    day.isRestDay ? "bg-slate-50/70" : "bg-white"
                  }`}
                >
                  {/* Day Header + Availability Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                        {formatShortDate(day.date)}
                      </span>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        {day.date}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      {day.isRestDay ? (
                        <span className="text-xs font-medium text-slate-600">
                          Rest Day (0m capacity)
                        </span>
                      ) : (
                        <span className="text-xs font-mono tabular-nums text-slate-700">
                          {usedMinutes}m / {day.baseCapacityMinutes}m used (
                          {formatMinutesAsDuration(usedMinutes)})
                        </span>
                      )}
                      {hasOverride && (
                        <span className="text-xs text-blue-700 font-medium">
                          Custom day capacity
                        </span>
                      )}
                    </div>

                    {/* Per-day Rebalance Controls */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label className="inline-flex items-center gap-1.5 text-slate-600">
                        <span>Day cap (min):</span>
                        <input
                          type="number"
                          min={0}
                          max={720}
                          step={15}
                          disabled={day.isRestDay}
                          aria-label={`Available study minutes for ${day.date}`}
                          value={day.isRestDay ? 0 : day.baseCapacityMinutes}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onOverrideDayCapacity(day.date, val);
                          }}
                          className="w-18 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                      <button
                        type="button"
                        aria-pressed={day.isRestDay}
                        onClick={() => onToggleDayRest(day.date, day.isRestDay)}
                        className={`px-2.5 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          day.isRestDay
                            ? "border-slate-800 bg-slate-800 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {day.isRestDay ? "Rest Day (On)" : "Mark Rest"}
                      </button>
                    </div>
                  </div>

                  {/* Study Blocks for Day */}
                  {day.blocks.length === 0 ? (
                    <p className="text-xs text-slate-500 pl-1">
                      {day.isRestDay
                        ? "Rest day — no study blocks scheduled."
                        : "Open capacity — no deadlines require blocks here or no confirmed items."}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                      {day.blocks.map((block) => {
                        const isCompleted = block.status === "completed";
                        return (
                          <div
                            key={block.id}
                            className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                              isCompleted ? "bg-emerald-50/40" : "bg-white hover:bg-slate-50/60"
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={isCompleted}
                                aria-label={`Mark ${block.deliverableTitle} block ${block.sequenceIndex} as ${
                                  isCompleted ? "incomplete" : "completed and locked"
                                }`}
                                onClick={() => onToggleBlockComplete(block.id)}
                                className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                  isCompleted
                                    ? "bg-emerald-700 border-emerald-700 text-white"
                                    : "bg-white border-slate-300 hover:border-blue-600"
                                }`}
                              >
                                {isCompleted && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                              </button>

                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span
                                    className={`text-sm font-medium ${
                                      isCompleted
                                        ? "text-slate-600 line-through"
                                        : "text-slate-900"
                                    }`}
                                  >
                                    {block.deliverableTitle}
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    {block.course} · {block.type}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-600">
                                  {block.focusLabel} · Block {block.sequenceIndex}/
                                  {block.totalBlocksForDeliverable}
                                  {block.deadline
                                    ? ` · Due ${formatShortDate(block.deadline)}`
                                    : ""}
                                  {block.gradeWeightPct !== null
                                    ? ` · Weight ${block.gradeWeightPct}%`
                                    : " · Weight Unknown"}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0 text-xs font-mono tabular-nums">
                              {isCompleted && (
                                <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                                  <Lock className="w-3 h-3" aria-hidden="true" />
                                  <span>Locked</span>
                                </span>
                              )}
                              <span className="font-semibold text-slate-900">
                                {block.durationMinutes}m
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
