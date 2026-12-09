import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

interface ExtractRequestBody {
  syllabusText?: unknown;
  sprintStart?: unknown;
  sprintEnd?: unknown;
  referenceYear?: unknown;
}

interface RawGeminiDeliverable {
  title?: string;
  course?: string;
  type?: string;
  deadline?: string;
  deadlineConfidence?: string;
  gradeWeightPct?: number;
  suggestedMinutes?: number;
  sourceExcerpt?: string;
}

interface RawGeminiResponse {
  courseName?: string;
  assumptions?: string[];
  deliverables?: RawGeminiDeliverable[];
}

const VALID_TYPES = new Set([
  "Assignment",
  "Exam",
  "Project",
  "Lab",
  "Reading",
  "Quiz",
  "Other",
]);

function normalizeType(value: string | undefined): string {
  if (!value) return "Assignment";
  const trimmed = value.trim();
  if (VALID_TYPES.has(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  if (lower.includes("exam") || lower.includes("midterm") || lower.includes("final")) return "Exam";
  if (lower.includes("proj") || lower.includes("paper") || lower.includes("presentation")) return "Project";
  if (lower.includes("lab")) return "Lab";
  if (lower.includes("read")) return "Reading";
  if (lower.includes("quiz")) return "Quiz";
  return "Assignment";
}

function normalizeIsoDate(value: string | undefined): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  syllabusText: string,
  sprintStart: string,
  sprintEnd: string,
  referenceYear: string
) {
  const prompt = `Extract all graded and ungraded student deliverables, assignments, exams, labs, projects, quizzes, and required readings from the pasted university syllabus text below.

Context:
- Target study sprint window: ${sprintStart || "Not specified"} to ${sprintEnd || "Not specified"}
- Reference year if dates omit a year: ${referenceYear}

Rules:
1. Extract every distinct deliverable mentioned in the syllabus.
2. Convert deadlines to ISO YYYY-MM-DD format when a month/day is given (using the reference year or sprint window year when year is omitted). If no deadline is stated, set deadline to "" and deadlineConfidence to "missing".
3. Extract grade weight as a percentage number (0 to 100) ONLY if explicitly stated in the syllabus (e.g., "15%" -> 15). If grade weight is not stated, TBD, or unclear, set gradeWeightPct to -1 (never invent a weight).
4. Provide a sensible initial suggestedMinutes estimate (> 0, e.g., 60, 90, 120, 180, 240) if the task scope gives clues, or 90 as a neutral starting point for the student to confirm.
5. Keep sourceExcerpt short (under 140 characters) quoting the syllabus line.
6. List any parsing assumptions (e.g., inferred year, grouped readings, unknown weights) in assumptions.

Syllabus Text:
"""
${syllabusText}
"""`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "You are a precise academic syllabus parser. Return strictly structured JSON matching the schema. Never invent grade weights or dates that are not supported by the syllabus.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              courseName: {
                type: Type.STRING,
                description: "Course code and title if present, otherwise empty string.",
              },
              assumptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Short notes about inferred years, missing deadlines, or unknown weights.",
              },
              deliverables: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    course: { type: Type.STRING },
                    type: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    deadlineConfidence: { type: Type.STRING },
                    gradeWeightPct: { type: Type.NUMBER },
                    suggestedMinutes: { type: Type.INTEGER },
                    sourceExcerpt: { type: Type.STRING },
                  },
                  required: [
                    "title",
                    "type",
                    "deadline",
                    "deadlineConfidence",
                    "gradeWeightPct",
                    "suggestedMinutes",
                  ],
                },
              },
            },
            required: ["courseName", "assumptions", "deliverables"],
          },
        },
      });
      return response;
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const hasKey = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");
    res.json({ ok: true, geminiConfigured: hasKey });
  });

  app.post("/api/extract-syllabus", async (req, res) => {
    const body = (req.body ?? {}) as ExtractRequestBody;
    const syllabusText =
      typeof body.syllabusText === "string" ? body.syllabusText.trim() : "";
    const sprintStart =
      typeof body.sprintStart === "string" ? body.sprintStart.trim() : "";
    const sprintEnd =
      typeof body.sprintEnd === "string" ? body.sprintEnd.trim() : "";
    const referenceYear =
      typeof body.referenceYear === "string" && /^\d{4}$/.test(body.referenceYear.trim())
        ? body.referenceYear.trim()
        : String(new Date().getFullYear());

    if (!syllabusText) {
      res.status(400).json({
        error: "Syllabus text is required before running extraction.",
        code: "MISSING_SYLLABUS",
      });
      return;
    }

    if (syllabusText.length > 40000) {
      res.status(400).json({
        error: "Syllabus text exceeds 40,000 characters. Please paste the relevant course section.",
        code: "TEXT_TOO_LONG",
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      res.status(503).json({
        error:
          "Server Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets, or continue with Manual Entry without an API key.",
        code: "GEMINI_KEY_MISSING",
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const response = await callGeminiWithRetry(
        ai,
        syllabusText,
        sprintStart,
        sprintEnd,
        referenceYear
      );

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({
          error: "Gemini returned an empty response. Your entries are preserved—please retry or use Manual Entry.",
          code: "EMPTY_MODEL_RESPONSE",
        });
        return;
      }

      const parsed = JSON.parse(rawText) as RawGeminiResponse;
      const fallbackCourse = parsed.courseName?.trim() || "Course";
      const items = Array.isArray(parsed.deliverables) ? parsed.deliverables : [];

      const deliverables = items
        .filter((item) => item && typeof item.title === "string" && item.title.trim().length > 0)
        .map((item, idx) => {
          const deadline = normalizeIsoDate(item.deadline);
          const rawWeight = typeof item.gradeWeightPct === "number" ? item.gradeWeightPct : -1;
          const gradeWeightPct =
            rawWeight >= 0 && rawWeight <= 100 ? Math.round(rawWeight * 10) / 10 : null;
          const suggestedMinutes =
            typeof item.suggestedMinutes === "number" && item.suggestedMinutes > 0
              ? Math.max(15, Math.min(2400, Math.round(item.suggestedMinutes / 5) * 5))
              : 90;

          return {
            id: `parsed-${Date.now()}-${idx}`,
            title: item.title!.trim(),
            course: item.course?.trim() || fallbackCourse,
            type: normalizeType(item.type),
            deadline,
            deadlineConfidence:
              deadline === null
                ? "missing"
                : item.deadlineConfidence === "inferred"
                  ? "inferred"
                  : "exact",
            gradeWeightPct,
            estimatedMinutes: suggestedMinutes,
            confirmed: false,
            sourceExcerpt: (item.sourceExcerpt ?? "").trim().slice(0, 160),
          };
        });

      res.json({
        courseName: fallbackCourse,
        assumptions: Array.isArray(parsed.assumptions)
          ? parsed.assumptions.filter((a) => typeof a === "string" && a.trim().length > 0)
          : [],
        deliverables,
      });
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const message =
        err instanceof Error ? err.message : "Failed to extract deliverables with Gemini.";

      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            "Gemini API rejected the request. Please check your GEMINI_API_KEY in Settings > Secrets, or switch to Manual Entry.",
          code: "GEMINI_AUTH_ERROR",
        });
        return;
      }

      if (status === 429) {
        res.status(429).json({
          error:
            "Gemini rate limit reached. Your syllabus text is preserved—wait a moment and retry, or continue with Manual Entry.",
          code: "GEMINI_RATE_LIMIT",
        });
        return;
      }

      res.status(502).json({
        error: `Extraction failed: ${message}. Your entries are preserved—you can retry or add deliverables manually.`,
        code: "GEMINI_REQUEST_FAILED",
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SprintSyllabus server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
