import { AlertCircle, ArrowRight, X } from "lucide-react";
import type { MissingInputField, SprintConfig } from "../types/planner";

interface MissingInputsPromptProps {
  missingFields: MissingInputField[];
  syllabusText: string;
  config: SprintConfig;
  onChangeSyllabusText: (text: string) => void;
  onChangeConfig: (patch: Partial<SprintConfig>) => void;
  onSubmitAnswer: () => void;
  onSwitchToManual: () => void;
  onDismiss: () => void;
}

export function MissingInputsPrompt({
  missingFields,
  syllabusText,
  config,
  onChangeSyllabusText,
  onChangeConfig,
  onSubmitAnswer,
  onSwitchToManual,
  onDismiss,
}: MissingInputsPromptProps) {
  if (missingFields.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Missing required sprint inputs"
      className="bg-amber-50/70 border border-amber-300 rounded-lg p-4 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              One quick clarification before building your sprint
            </h3>
            <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
              Please provide the missing required details below so we can calculate exact minute
              capacity before each deadline:
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss clarification prompt"
          className="p-1 text-slate-500 hover:text-slate-900 rounded focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3">
        {missingFields.map((field) => {
          if (field.key === "syllabusOrDeliverables") {
            return (
              <div key={field.key} className="space-y-1.5">
                <label
                  htmlFor="clarify-syllabus"
                  className="block text-xs font-semibold text-slate-900"
                >
                  {field.label}
                </label>
                <p className="text-xs text-slate-600">{field.hint}</p>
                <textarea
                  id="clarify-syllabus"
                  rows={4}
                  value={syllabusText}
                  onChange={(e) => onChangeSyllabusText(e.target.value)}
                  placeholder="Paste assignment dates, exams, weights, and topics here..."
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                <button
                  type="button"
                  onClick={onSwitchToManual}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2"
                >
                  Or skip syllabus paste and enter deliverables manually
                </button>
              </div>
            );
          }

          if (field.key === "sprintStart") {
            return (
              <div key={field.key} className="space-y-1">
                <label
                  htmlFor="clarify-start"
                  className="block text-xs font-semibold text-slate-900"
                >
                  {field.label}
                </label>
                <p className="text-xs text-slate-600">{field.hint}</p>
                <input
                  id="clarify-start"
                  type="date"
                  value={config.sprintStart}
                  onChange={(e) => onChangeConfig({ sprintStart: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            );
          }

          if (field.key === "sprintEnd") {
            return (
              <div key={field.key} className="space-y-1">
                <label
                  htmlFor="clarify-end"
                  className="block text-xs font-semibold text-slate-900"
                >
                  {field.label}
                </label>
                <p className="text-xs text-slate-600">{field.hint}</p>
                <input
                  id="clarify-end"
                  type="date"
                  value={config.sprintEnd}
                  onChange={(e) => onChangeConfig({ sprintEnd: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            );
          }

          return (
            <div key={field.key} className="space-y-1">
              <label
                htmlFor="clarify-minutes"
                className="block text-xs font-semibold text-slate-900"
              >
                {field.label}
              </label>
              <p className="text-xs text-slate-600">{field.hint}</p>
              <input
                id="clarify-minutes"
                type="number"
                min={15}
                max={720}
                step={15}
                value={config.dailyStudyMinutes || ""}
                onChange={(e) =>
                  onChangeConfig({ dailyStudyMinutes: Math.max(0, Number(e.target.value) || 0) })
                }
                placeholder="120"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSubmitAnswer}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <span>Apply &amp; Continue</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
