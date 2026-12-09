import { useEffect, useMemo, useState } from "react";
import type {
  Deliverable,
  MissingInputField,
  SprintConfig,
  SprintPlan,
  StudyBlock,
} from "./types/planner";
import {
  buildDeterministicSprintPlan,
  findMissingRequiredInputs,
} from "./lib/scheduler";
import {
  buildSampleConfig,
  buildSampleDeliverables,
  buildSampleSyllabusText,
} from "./lib/sampleData";
import { SyllabusInputPanel } from "./components/SyllabusInputPanel";
import { DeliverablesTable } from "./components/DeliverablesTable";
import { OverloadAudit } from "./components/OverloadAudit";
import { DailyScheduleView } from "./components/DailyScheduleView";

const STORAGE_KEY = "sprint-syllabus-state-v1";

interface PersistedState {
  inputMode: "ai" | "manual";
  syllabusText: string;
  config: SprintConfig;
  deliverables: Deliverable[];
  blocks: StudyBlock[];
  parserAssumptions: string[];
}

function loadInitialState(): PersistedState {
  const defaultConfig = buildSampleConfig();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && parsed.config && Array.isArray(parsed.deliverables)) {
        return {
          inputMode: parsed.inputMode === "manual" ? "manual" : "ai",
          syllabusText: typeof parsed.syllabusText === "string" ? parsed.syllabusText : "",
          config: parsed.config,
          deliverables: parsed.deliverables,
          blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
          parserAssumptions: Array.isArray(parsed.parserAssumptions)
            ? parsed.parserAssumptions
            : [],
        };
      }
    }
  } catch {
    // Fallback to clean initial state
  }

  return {
    inputMode: "ai",
    syllabusText: "",
    config: defaultConfig,
    deliverables: [],
    blocks: [],
    parserAssumptions: [],
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [inputMode, setInputMode] = useState<"ai" | "manual">(initial.inputMode);
  const [syllabusText, setSyllabusText] = useState<string>(initial.syllabusText);
  const [config, setConfig] = useState<SprintConfig>(initial.config);
  const [deliverables, setDeliverables] = useState<Deliverable[]>(initial.deliverables);
  const [storedBlocks, setStoredBlocks] = useState<StudyBlock[]>(initial.blocks);
  const [parserAssumptions, setParserAssumptions] = useState<string[]>(
    initial.parserAssumptions
  );

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<MissingInputField[]>([]);
  const [pendingAction, setPendingAction] = useState<"extract" | "schedule" | null>(null);
  const [lastRebalanceReason, setLastRebalanceReason] = useState<string | undefined>(
    undefined
  );

  // Compute deterministic sprint plan from current state
  const plan: SprintPlan = useMemo(() => {
    return buildDeterministicSprintPlan({
      config,
      deliverables,
      existingBlocks: storedBlocks,
      parserAssumptions,
      rebalanceReason: lastRebalanceReason,
    });
  }, [config, deliverables, storedBlocks, parserAssumptions, lastRebalanceReason]);

  // Persist user entries & completed blocks locally
  useEffect(() => {
    try {
      const payload: PersistedState = {
        inputMode,
        syllabusText,
        config,
        deliverables,
        blocks: plan.blocks,
        parserAssumptions,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [inputMode, syllabusText, config, deliverables, plan.blocks, parserAssumptions]);

  const handleChangeConfig = (patch: Partial<SprintConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleRestWeekday = (weekday: number) => {
    setStoredBlocks(plan.blocks);
    setLastRebalanceReason("Updated weekly rest days");
    setConfig((prev) => {
      const exists = prev.restWeekdays.includes(weekday);
      return {
        ...prev,
        restWeekdays: exists
          ? prev.restWeekdays.filter((w) => w !== weekday)
          : [...prev.restWeekdays, weekday],
      };
    });
  };

  const handleLoadSampleSyllabus = () => {
    const sampleConfig = buildSampleConfig();
    setConfig(sampleConfig);
    setInputMode("ai");
    setSyllabusText(buildSampleSyllabusText(sampleConfig.sprintStart));
    setExtractError(null);
    setMissingFields([]);
    setPendingAction(null);
  };

  const handleLoadSampleManual = () => {
    const sampleConfig = buildSampleConfig();
    const sampleItems = buildSampleDeliverables(sampleConfig.sprintStart);
    setConfig(sampleConfig);
    setInputMode("manual");
    setSyllabusText(buildSampleSyllabusText(sampleConfig.sprintStart));
    setDeliverables(sampleItems);
    setStoredBlocks([]);
    setParserAssumptions([
      "Loaded built-in CS 340 sample deliverables with two unknown grade weights.",
    ]);
    setLastRebalanceReason(undefined);
    setExtractError(null);
    setMissingFields([]);
    setPendingAction(null);
  };

  const handleClearAll = () => {
    setSyllabusText("");
    setDeliverables([]);
    setStoredBlocks([]);
    setParserAssumptions([]);
    setLastRebalanceReason(undefined);
    setExtractError(null);
    setMissingFields([]);
    setPendingAction(null);
  };

  const runExtractionRequest = async () => {
    setIsExtracting(true);
    setExtractError(null);

    try {
      const referenceYear = config.sprintStart
        ? config.sprintStart.slice(0, 4)
        : String(new Date().getFullYear());

      const response = await fetch("/api/extract-syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          syllabusText,
          sprintStart: config.sprintStart,
          sprintEnd: config.sprintEnd,
          referenceYear,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Keep all entries intact on request errors
        setExtractError(
          typeof data?.error === "string"
            ? data.error
            : "Could not extract syllabus items. Your text and settings are preserved."
        );
        return;
      }

      const extracted = Array.isArray(data?.deliverables)
        ? (data.deliverables as Deliverable[])
        : [];
      const notes = Array.isArray(data?.assumptions)
        ? (data.assumptions as string[])
        : [];

      if (extracted.length === 0) {
        setExtractError(
          "No deliverables were found in that text. Your text is preserved—try pasting the assignment schedule section or add deliverables manually."
        );
        return;
      }

      // Preserve any previously completed blocks if IDs don't conflict; reset planned blocks for review
      setDeliverables(extracted);
      setStoredBlocks([]);
      setParserAssumptions(notes);
      setLastRebalanceReason(undefined);
    } catch {
      setExtractError(
        "Network error reaching the syllabus extraction service. Your entries are preserved—retry or switch to Manual Entry."
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleExtractSyllabus = () => {
    const missing = findMissingRequiredInputs({
      mode: "extract",
      syllabusText,
      deliverablesCount: deliverables.length,
      config,
    });
    if (missing.length > 0) {
      setMissingFields(missing);
      setPendingAction("extract");
      return;
    }
    setMissingFields([]);
    setPendingAction(null);
    void runExtractionRequest();
  };

  const handleBuildSprint = () => {
    const missing = findMissingRequiredInputs({
      mode: "schedule",
      syllabusText,
      deliverablesCount: deliverables.length,
      config,
    });
    if (missing.length > 0) {
      setMissingFields(missing);
      setPendingAction("schedule");
      return;
    }
    setMissingFields([]);
    setPendingAction(null);
    setStoredBlocks(plan.blocks);
    setLastRebalanceReason("Rebuilt sprint schedule from current deliverables and capacity");
  };

  const handleSubmitClarification = () => {
    const mode = pendingAction ?? (inputMode === "ai" ? "extract" : "schedule");
    const stillMissing = findMissingRequiredInputs({
      mode,
      syllabusText,
      deliverablesCount: deliverables.length,
      config,
    });
    setMissingFields(stillMissing);
    if (stillMissing.length > 0) return;

    const action = pendingAction;
    setPendingAction(null);
    if (action === "extract") {
      void runExtractionRequest();
    } else if (deliverables.length === 0 && syllabusText.trim().length > 0) {
      void runExtractionRequest();
    } else {
      setStoredBlocks(plan.blocks);
      setLastRebalanceReason("Built sprint after clarifying required inputs");
    }
  };

  const handleAddDeliverable = () => {
    const newItem: Deliverable = {
      id: `manual-${Date.now()}`,
      title: "New Assignment",
      course: deliverables[0]?.course || "Course",
      type: "Assignment",
      deadline: config.sprintEnd || null,
      deadlineConfidence: config.sprintEnd ? "exact" : "missing",
      gradeWeightPct: null,
      estimatedMinutes: 120,
      confirmed: true,
    };
    setDeliverables((prev) => [...prev, newItem]);
  };

  const handleUpdateDeliverable = (id: string, patch: Partial<Deliverable>) => {
    setStoredBlocks(plan.blocks);
    setDeliverables((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
    );
  };

  const handleDeleteDeliverable = (id: string) => {
    setStoredBlocks(plan.blocks);
    setDeliverables((prev) => prev.filter((d) => d.id !== id));
    setLastRebalanceReason("Removed deliverable and rebalanced remaining schedule");
  };

  const handleConfirmAll = () => {
    setStoredBlocks(plan.blocks);
    setDeliverables((prev) => prev.map((d) => ({ ...d, confirmed: true })));
    setLastRebalanceReason("Confirmed all deliverables into sprint");
  };

  const handleToggleBlockComplete = (blockId: string) => {
    const updatedBlocks = plan.blocks.map((b) =>
      b.id === blockId
        ? { ...b, status: b.status === "completed" ? ("planned" as const) : ("completed" as const) }
        : b
    );
    setStoredBlocks(updatedBlocks);
    setLastRebalanceReason("Updated block completion status (completed blocks locked)");
  };

  const handleOverrideDayCapacity = (date: string, capacityMinutes: number | undefined) => {
    setStoredBlocks(plan.blocks);
    setConfig((prev) => ({
      ...prev,
      dayOverrides: {
        ...prev.dayOverrides,
        [date]: {
          ...prev.dayOverrides[date],
          capacityMinutes,
        },
      },
    }));
    setLastRebalanceReason(`Adjusted ${date} capacity to ${capacityMinutes ?? 0} min`);
  };

  const handleToggleDayRest = (date: string, currentIsRest: boolean) => {
    setStoredBlocks(plan.blocks);
    setConfig((prev) => ({
      ...prev,
      dayOverrides: {
        ...prev.dayOverrides,
        [date]: {
          ...prev.dayOverrides[date],
          isRestDay: !currentIsRest,
        },
      },
    }));
    setLastRebalanceReason(
      !currentIsRest ? `Marked ${date} as a rest day (0m)` : `Restored ${date} as a study day`
    );
  };

  const handleResetDayOverrides = () => {
    setStoredBlocks(plan.blocks);
    setConfig((prev) => ({ ...prev, dayOverrides: {} }));
    setLastRebalanceReason("Reset custom per-day capacity overrides");
  };

  const handleRebalance = (reason: string) => {
    setStoredBlocks(plan.blocks);
    setLastRebalanceReason(reason);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SprintSyllabus
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#syllabus-input"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Syllabus Input
            </a>
            <a
              href="#deadlines"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Deadlines
            </a>
            <a
              href="#overload-audit"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overload Audit
            </a>
            <a
              href="#daily-schedule"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Daily Schedule
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleLoadSampleManual}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Load Sample Sprint
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="top" className="max-w-[1400px] mx-auto px-6 py-7 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Syllabus-to-Study-Sprint Planner
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Turn course syllabi into a deterministic, minute-accurate one- or two-week study
            sprint with deadline capacity checks and locked completed blocks.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Left Rail: Inputs, Preferences & Assumptions */}
          <div className="w-full lg:w-[400px] shrink-0">
            <SyllabusInputPanel
              inputMode={inputMode}
              syllabusText={syllabusText}
              config={config}
              isExtracting={isExtracting}
              extractError={extractError}
              missingFields={missingFields}
              assumptions={plan.assumptions}
              onChangeInputMode={(mode) => {
                setInputMode(mode);
                setExtractError(null);
              }}
              onChangeSyllabusText={setSyllabusText}
              onChangeConfig={handleChangeConfig}
              onToggleRestWeekday={handleToggleRestWeekday}
              onLoadSampleSyllabus={handleLoadSampleSyllabus}
              onLoadSampleManual={handleLoadSampleManual}
              onClearAll={handleClearAll}
              onExtractSyllabus={handleExtractSyllabus}
              onBuildSprint={handleBuildSprint}
              onSubmitClarification={handleSubmitClarification}
              onDismissClarification={() => {
                setMissingFields([]);
                setPendingAction(null);
              }}
              onClearExtractError={() => setExtractError(null)}
            />
          </div>

          {/* Right Main Workspace: Deadlines, Overload Audit & Daily Schedule */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            <DeliverablesTable
              deliverables={deliverables}
              audits={plan.audits}
              isLoading={isExtracting}
              onAddDeliverable={handleAddDeliverable}
              onUpdateDeliverable={handleUpdateDeliverable}
              onDeleteDeliverable={handleDeleteDeliverable}
              onConfirmAll={handleConfirmAll}
              onRebuildSprint={handleBuildSprint}
              onLoadSampleManual={handleLoadSampleManual}
            />

            <OverloadAudit audits={plan.audits} totals={plan.totals} />

            <DailyScheduleView
              days={plan.days}
              nextAction={plan.nextAction}
              config={config}
              rebalanceReport={plan.rebalanceReport}
              onToggleBlockComplete={handleToggleBlockComplete}
              onOverrideDayCapacity={handleOverrideDayCapacity}
              onToggleDayRest={handleToggleDayRest}
              onRebalance={handleRebalance}
              onResetDayOverrides={handleResetDayOverrides}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
