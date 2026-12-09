import { AlertTriangle, BookOpen, Calendar, Clock, Loader2, Sparkles, Wrench } from "lucide-react";
import type { MissingInputField, SprintConfig } from "../types/planner";
import { addDaysIso, enumerateDates } from "../lib/scheduler";
import { MissingInputsPrompt } from "./MissingInputsPrompt";

interface SyllabusInputPanelProps {
  inputMode: "ai" | "manual";
  syllabusText: string;
  config: SprintConfig;
  isExtracting: boolean;
  extractError: string | null;
  missingFields: MissingInputField[];
  assumptions: string[];
  onChangeInputMode: (mode: "ai" | "manual") => void;
  onChangeSyllabusText: (text: string) => void;
  onChangeConfig: (patch: Partial<SprintConfig>) => void;
  onToggleRestWeekday: (weekday: number) => void;
  onLoadSampleSyllabus: () => void;
  onLoadSampleManual: () => void;
  onClearAll: () => void;
  onExtractSyllabus: () => void;
  onBuildSprint: () => void;
  onSubmitClarification: () => void;
  onDismissClarification: () => void;
  onClearExtractError: () => void;
}

const WEEKDAYS = [
  { idx: 1, label: "Mon" },
  { idx: 2, label: "Tue" },
  { idx: 3, label: "Wed" },
  { idx: 4, label: "Thu" },
  { idx: 5, label: "Fri" },
  { idx: 6, label: "Sat" },
  { idx: 0, label: "Sun" },
];

const DAILY_MINUTE_PRESETS = [90, 120, 180, 240];
const BLOCK_LENGTH_OPTIONS = [30, 45, 50, 60, 90];

export function SyllabusInputPanel({
  inputMode,
  syllabusText,
  config,
  isExtracting,
  extractError,
  missingFields,
  assumptions,
  onChangeInputMode,
  onChangeSyllabusText,
  onChangeConfig,
  onToggleRestWeekday,
  onLoadSampleSyllabus,
  onLoadSampleManual,
  onClearAll,
  onExtractSyllabus,
  onBuildSprint,
  onSubmitClarification,
  onDismissClarification,
  onClearExtractError,
}: SyllabusInputPanelProps) {
  const sprintDaysCount = enumerateDates(config.sprintStart, config.sprintEnd).length;
  const hoursPerDay = config.dailyStudyMinutes > 0 ? (config.dailyStudyMinutes / 60).toFixed(1) : "0.0";

  const setSprintDuration = (days: number) => {
    const baseStart = config.sprintStart || new Date().toISOString().slice(0, 10);
    onChangeConfig({
      sprintStart: baseStart,
      sprintEnd: addDaysIso(baseStart, days - 1),
    });
  };

  return (
    <aside id="syllabus-input" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            1. Syllabus &amp; Sprint Setup
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Mode Switch */}
        <div
          role="tablist"
          aria-label="Input workflow mode"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === "ai"}
            onClick={() => onChangeInputMode("ai")}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              inputMode === "ai"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Gemini Extract</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === "manual"}
            onClick={() => onChangeInputMode("manual")}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              inputMode === "manual"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Manual (No Key)</span>
          </button>
        </div>

        {/* Built-in Samples */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onLoadSampleSyllabus}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sample Syllabus</span>
          </button>
          <button
            type="button"
            onClick={onLoadSampleManual}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <span>Instant No-Key Sample</span>
          </button>
        </div>

        {/* Grouped Clarification Question (if required inputs are missing) */}
        <MissingInputsPrompt
          missingFields={missingFields}
          syllabusText={syllabusText}
          config={config}
          onChangeSyllabusText={onChangeSyllabusText}
          onChangeConfig={onChangeConfig}
          onSubmitAnswer={onSubmitClarification}
          onSwitchToManual={() => {
            onChangeInputMode("manual");
            onDismissClarification();
          }}
          onDismiss={onDismissClarification}
        />

        {/* Syllabus Textarea (visible in AI mode or collapsible reference in Manual mode) */}
        {inputMode === "ai" ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="syllabus-textarea"
                className="block text-xs font-medium text-slate-700"
              >
                Pasted Syllabus Text
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {syllabusText.length.toLocaleString()} chars
              </span>
            </div>
            <textarea
              id="syllabus-textarea"
              rows={7}
              value={syllabusText}
              onChange={(e) => onChangeSyllabusText(e.target.value)}
              placeholder="Paste course schedule, assignments, exam dates, and grade percentages..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 leading-relaxed"
            />
          </div>
        ) : (
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1.5">
            <p className="font-semibold text-slate-900">Manual No-Key Workflow Active</p>
            <p className="leading-relaxed">
              Add or edit deliverables, deadlines, grade weights (or Unknown), and effort minutes
              directly in the Deadlines table, then build your deterministic sprint.
            </p>
          </div>
        )}

        {/* API Error Banner (Preserves all entries) */}
        {extractError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3.5 space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-red-900 space-y-1">
                <p className="font-semibold">Extraction could not complete (your text is kept)</p>
                <p className="leading-relaxed text-red-800">{extractError}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-6">
              <button
                type="button"
                onClick={() => {
                  onClearExtractError();
                  onChangeInputMode("manual");
                }}
                className="px-2.5 py-1.5 rounded-md bg-white border border-red-200 text-xs font-medium text-red-900 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
              >
                Use Manual Entry
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearExtractError();
                  onLoadSampleManual();
                }}
                className="px-2.5 py-1.5 rounded-md bg-white border border-red-200 text-xs font-medium text-red-900 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
              >
                Load No-Key Sample
              </button>
            </div>
          </div>
        )}

        <hr className="border-slate-200" />

        {/* Sprint Date Range */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Sprint Dates</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSprintDuration(7)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  sprintDaysCount === 7
                    ? "bg-blue-50 text-blue-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                1 Week
              </button>
              <button
                type="button"
                onClick={() => setSprintDuration(14)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  sprintDaysCount === 14
                    ? "bg-blue-50 text-blue-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                2 Weeks
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sprint-start" className="block text-xs text-slate-600 mb-1">
                Start Date
              </label>
              <input
                id="sprint-start"
                type="date"
                value={config.sprintStart}
                onChange={(e) => onChangeConfig({ sprintStart: e.target.value })}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label htmlFor="sprint-end" className="block text-xs text-slate-600 mb-1">
                End Date
              </label>
              <input
                id="sprint-end"
                type="date"
                value={config.sprintEnd}
                onChange={(e) => onChangeConfig({ sprintEnd: e.target.value })}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          {sprintDaysCount > 0 && (
            <p className="text-xs text-slate-500 tabular-nums">
              {sprintDaysCount} days selected
              {sprintDaysCount > 14 ? " (consider trimming to 7–14 days for a focused sprint)" : ""}
            </p>
          )}
        </div>

        {/* Daily Study Minutes */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="daily-study-minutes"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
            >
              <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Daily Study Capacity (min)</span>
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {hoursPerDay} hrs/day
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="daily-study-minutes"
              type="number"
              min={0}
              max={720}
              step={15}
              value={config.dailyStudyMinutes || ""}
              onChange={(e) =>
                onChangeConfig({ dailyStudyMinutes: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-28 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <div className="flex flex-wrap items-center gap-1">
              {DAILY_MINUTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeConfig({ dailyStudyMinutes: preset })}
                  className={`px-2 py-1.5 text-xs font-mono tabular-nums rounded border transition-colors whitespace-nowrap shrink-0 ${
                    config.dailyStudyMinutes === preset
                      ? "border-blue-600 bg-blue-50 text-blue-800 font-medium"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Optional Block Length */}
        <div className="space-y-2">
          <label
            htmlFor="block-length-select"
            className="block text-xs font-medium text-slate-700"
          >
            Study Block Length (optional)
          </label>
          <div className="flex flex-wrap items-center gap-1.5" id="block-length-select">
            {BLOCK_LENGTH_OPTIONS.map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => onChangeConfig({ blockLengthMinutes: len })}
                className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded border transition-colors whitespace-nowrap shrink-0 ${
                  config.blockLengthMinutes === len
                    ? "border-blue-600 bg-blue-50 text-blue-800 font-medium"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {len}m
              </button>
            ))}
          </div>
        </div>

        {/* Optional Rest Days */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-700">
            Weekly Rest Days (optional, 0 min)
          </span>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((wd) => {
              const isRest = config.restWeekdays.includes(wd.idx);
              return (
                <button
                  key={wd.idx}
                  type="button"
                  aria-pressed={isRest}
                  onClick={() => onToggleRestWeekday(wd.idx)}
                  className={`py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                    isRest
                      ? "border-slate-800 bg-slate-800 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {wd.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="pt-1">
          {inputMode === "ai" ? (
            <button
              type="button"
              disabled={isExtracting}
              onClick={onExtractSyllabus}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Extracting Deliverables...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Extract Deliverables</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onBuildSprint}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span>Build Study Sprint</span>
            </button>
          )}
        </div>
      </div>

      {/* Explicit Planner Assumptions */}
      {assumptions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900">Active Planner Assumptions</h3>
          <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
            {assumptions.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
