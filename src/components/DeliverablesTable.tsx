import { useState } from "react";
import { AlertTriangle, Check, CheckCheck, Plus, Trash2 } from "lucide-react";
import type { Deliverable, DeliverableAudit, DeliverableType } from "../types/planner";
import { formatMinutesAsDuration, formatShortDate } from "../lib/scheduler";

interface DeliverablesTableProps {
  deliverables: Deliverable[];
  audits: DeliverableAudit[];
  isLoading: boolean;
  onAddDeliverable: () => void;
  onUpdateDeliverable: (id: string, patch: Partial<Deliverable>) => void;
  onDeleteDeliverable: (id: string) => void;
  onConfirmAll: () => void;
  onRebuildSprint: () => void;
  onLoadSampleManual: () => void;
}

const DELIVERABLE_TYPES: DeliverableType[] = [
  "Assignment",
  "Exam",
  "Project",
  "Lab",
  "Reading",
  "Quiz",
  "Other",
];

type FilterTab = "all" | "unconfirmed" | "overloaded";

export function DeliverablesTable({
  deliverables,
  audits,
  isLoading,
  onAddDeliverable,
  onUpdateDeliverable,
  onDeleteDeliverable,
  onConfirmAll,
  onRebuildSprint,
  onLoadSampleManual,
}: DeliverablesTableProps) {
  const [filter, setFilter] = useState<FilterTab>("all");

  const auditMap = new Map(audits.map((a) => [a.deliverableId, a]));
  const unconfirmedCount = deliverables.filter((d) => !d.confirmed).length;
  const overloadedCount = deliverables.filter(
    (d) => (auditMap.get(d.id)?.unscheduledMinutes ?? 0) > 0
  ).length;

  const filtered = deliverables.filter((d) => {
    if (filter === "unconfirmed") return !d.confirmed;
    if (filter === "overloaded") return (auditMap.get(d.id)?.unscheduledMinutes ?? 0) > 0;
    return true;
  });

  return (
    <section
      id="deadlines"
      aria-labelledby="deadlines-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="deadlines-heading" className="text-base font-semibold text-slate-900">
            2. Deliverables, Deadlines &amp; Effort Confirmation
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Confirm parsed items, verify deadlines and grade weights (or mark unknown), and set
            minute effort estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unconfirmedCount > 0 && (
            <button
              type="button"
              onClick={onConfirmAll}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Confirm All ({unconfirmedCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddDeliverable}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Deliverable</span>
          </button>
          {deliverables.length > 0 && (
            <button
              type="button"
              onClick={onRebuildSprint}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Update Sprint</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Segmented Filter Tabs */}
      {deliverables.length > 0 && (
        <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === "all"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({deliverables.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unconfirmed")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === "unconfirmed"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Needs Confirmation ({unconfirmedCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("overloaded")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === "overloaded"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Overloaded ({overloadedCount})
            </button>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Total effort across confirmed items:{" "}
            <span className="font-mono font-medium text-slate-800">
              {deliverables
                .filter((d) => d.confirmed)
                .reduce((s, d) => s + d.estimatedMinutes, 0)}{" "}
              min
            </span>
          </div>
        </div>
      )}

      {/* Loading Skeleton State */}
      {isLoading ? (
        <div className="p-5 space-y-3" aria-busy="true" aria-label="Extracting deliverables">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-12 bg-slate-100 rounded-md animate-pulse"
            />
          ))}
        </div>
      ) : deliverables.length === 0 ? (
        <div className="px-6 py-12 text-center space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            No deliverables added yet
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            Paste a syllabus on the left and extract items with Gemini, or add your assignments and
            exams manually without an API key.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onAddDeliverable}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add First Deliverable</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleManual}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Load Instant Sample</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-10 text-center text-xs text-slate-600">
          No deliverables match the selected filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-5 pr-2 w-28">Confirm</th>
                <th className="py-2.5 px-3">Deliverable &amp; Course</th>
                <th className="py-2.5 px-3 w-40">Deadline</th>
                <th className="py-2.5 px-3 w-36">Grade Weight</th>
                <th className="py-2.5 px-3 w-40">Effort (min)</th>
                <th className="py-2.5 px-3 w-44 text-right">Sprint Allocation</th>
                <th className="py-2.5 pl-2 pr-5 w-12 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((item) => {
                const audit = auditMap.get(item.id);
                const isOverloaded = (audit?.unscheduledMinutes ?? 0) > 0;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-slate-50/70 ${
                      !item.confirmed ? "bg-amber-50/30" : ""
                    }`}
                  >
                    {/* Confirm button */}
                    <td className="py-3 pl-5 pr-2 align-top">
                      <button
                        type="button"
                        aria-pressed={item.confirmed}
                        onClick={() =>
                          onUpdateDeliverable(item.id, { confirmed: !item.confirmed })
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                          item.confirmed
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "border-amber-300 bg-white text-amber-900 hover:bg-amber-50"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{item.confirmed ? "Confirmed" : "Confirm"}</span>
                      </button>
                    </td>

                    {/* Title, Course, Type */}
                    <td className="py-3 px-3 align-top space-y-1.5">
                      <input
                        type="text"
                        aria-label={`Title for ${item.title}`}
                        value={item.title}
                        onChange={(e) =>
                          onUpdateDeliverable(item.id, { title: e.target.value })
                        }
                        placeholder="Deliverable title"
                        className="w-full rounded border border-transparent hover:border-slate-300 focus:border-blue-600 bg-transparent focus:bg-white px-1.5 py-1 text-sm font-medium text-slate-900 focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2 px-1.5 text-xs text-slate-600">
                        <input
                          type="text"
                          aria-label={`Course for ${item.title}`}
                          value={item.course}
                          onChange={(e) =>
                            onUpdateDeliverable(item.id, { course: e.target.value })
                          }
                          placeholder="Course"
                          className="w-24 rounded border border-transparent hover:border-slate-300 focus:border-blue-600 bg-transparent focus:bg-white px-1 py-0.5 text-xs text-slate-700 focus:outline-none"
                        />
                        <span aria-hidden="true">·</span>
                        <select
                          aria-label={`Type for ${item.title}`}
                          value={item.type}
                          onChange={(e) =>
                            onUpdateDeliverable(item.id, {
                              type: e.target.value as DeliverableType,
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                        >
                          {DELIVERABLE_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        {item.sourceExcerpt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className="text-slate-500 truncate max-w-[240px]"
                              title={item.sourceExcerpt}
                            >
                              {item.sourceExcerpt}
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    {/* Deadline */}
                    <td className="py-3 px-3 align-top space-y-1">
                      <input
                        type="date"
                        aria-label={`Deadline for ${item.title}`}
                        value={item.deadline ?? ""}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          onUpdateDeliverable(item.id, {
                            deadline: val,
                            deadlineConfidence: val ? "exact" : "missing",
                          });
                        }}
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <div className="flex items-center justify-between text-xs text-slate-500 px-0.5">
                        <span>{formatShortDate(item.deadline)}</span>
                        {item.deadline !== null && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDeliverable(item.id, {
                                deadline: null,
                                deadlineConfidence: "missing",
                              })
                            }
                            className="text-slate-500 hover:text-slate-900 underline"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Grade Weight or Unknown */}
                    <td className="py-3 px-3 align-top space-y-1">
                      {item.gradeWeightPct === null ? (
                        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                          <span className="text-xs font-medium text-slate-700">Unknown</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDeliverable(item.id, { gradeWeightPct: 10 })
                            }
                            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                          >
                            Set %
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              aria-label={`Grade weight percentage for ${item.title}`}
                              value={item.gradeWeightPct}
                              onChange={(e) => {
                                const num = Number(e.target.value);
                                onUpdateDeliverable(item.id, {
                                  gradeWeightPct: Number.isFinite(num)
                                    ? Math.max(0, Math.min(100, num))
                                    : 0,
                                });
                              }}
                              className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <span className="text-xs text-slate-600">%</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDeliverable(item.id, { gradeWeightPct: null })
                            }
                            className="text-xs text-slate-500 hover:text-slate-900 underline"
                          >
                            Mark unknown
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Effort Estimate (Minutes) */}
                    <td className="py-3 px-3 align-top space-y-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Decrease effort by 15 minutes for ${item.title}`}
                          onClick={() =>
                            onUpdateDeliverable(item.id, {
                              estimatedMinutes: Math.max(15, item.estimatedMinutes - 15),
                            })
                          }
                          className="px-2 py-1.5 rounded border border-slate-200 bg-white text-xs font-mono text-slate-700 hover:bg-slate-50"
                        >
                          -15
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={2400}
                          step={5}
                          aria-label={`Effort minutes for ${item.title}`}
                          value={item.estimatedMinutes}
                          onChange={(e) =>
                            onUpdateDeliverable(item.id, {
                              estimatedMinutes: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none text-right"
                        />
                        <button
                          type="button"
                          aria-label={`Increase effort by 15 minutes for ${item.title}`}
                          onClick={() =>
                            onUpdateDeliverable(item.id, {
                              estimatedMinutes: item.estimatedMinutes + 15,
                            })
                          }
                          className="px-2 py-1.5 rounded border border-slate-200 bg-white text-xs font-mono text-slate-700 hover:bg-slate-50"
                        >
                          +15
                        </button>
                      </div>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {formatMinutesAsDuration(item.estimatedMinutes)}
                      </p>
                    </td>

                    {/* Scheduled vs Unscheduled */}
                    <td className="py-3 px-3 align-top text-right space-y-1">
                      {!item.confirmed ? (
                        <span className="text-xs text-slate-500">Awaiting confirm</span>
                      ) : audit ? (
                        <div className="space-y-0.5 font-mono tabular-nums text-xs">
                          <div className="text-slate-900 font-medium">
                            {audit.scheduledMinutes}m scheduled
                          </div>
                          {isOverloaded ? (
                            <div className="inline-flex items-center justify-end gap-1 text-red-700 font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{audit.unscheduledMinutes}m unscheduled</span>
                            </div>
                          ) : (
                            <div className="text-emerald-700">
                              {audit.status === "completed" ? "Completed" : "Fits before due"}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Ready</span>
                      )}
                    </td>

                    {/* Delete */}
                    <td className="py-3 pl-2 pr-5 align-top text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteDeliverable(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
