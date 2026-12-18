"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Nav from "@/components/Nav";
import { DIVISIONS, allModules } from "@/lib/curriculum";
import {
  MODULE_STATUS_META,
  ModuleStatus,
  parseProgressFile,
  useProgress,
} from "@/lib/progress";
import { TOTAL_PROBLEMS, TOTAL_SOLVABLE } from "@/lib/problem-counts";
import { useAuth } from "@/lib/auth";

const STATUSES: ModuleStatus[] = ["reading", "practicing", "complete", "skipped"];

export default function ProgressPage() {
  const { modules, problems, reset, ready, synced, syncing } = useProgress();
  const { configured, session } = useAuth();
  const mods = allModules();

  const solved = Object.values(problems).filter(
    (s) => s === "solved" || s === "reviewed"
  ).length;
  const complete = mods.filter((m) => modules[m.module.slug] === "complete").length;

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <h1 className="text-3xl font-bold text-[var(--ink-strong)]">
          Your progress
        </h1>

        <p className="sans mt-3 text-sm text-[var(--ink-soft)]">
          {synced ? (
            syncing ? (
              "Syncing with your account."
            ) : (
              "Saved to your account and available on any device you sign in from."
            )
          ) : configured && !session ? (
            <>
              Saved in this browser only.{" "}
              <Link prefetch={false} href="/login" className="link">
                Sign in
              </Link>{" "}
              to keep it across devices.
            </>
          ) : (
            "Saved in this browser."
          )}
        </p>

        {ready && (
          <>
            <dl className="mt-8 grid grid-cols-2 gap-y-6 border-y border-[var(--rule)] py-6 sm:grid-cols-3">
              <Stat label="Modules complete" value={`${complete}`} of={`${mods.length}`} />
              <Stat label="Problems solved" value={`${solved}`} of={`${TOTAL_PROBLEMS}`} />
              <Stat label="Solvable on site" value={`${TOTAL_SOLVABLE}`} of={`${TOTAL_PROBLEMS}`} />
            </dl>

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
              {STATUSES.map((s) => (
                <span key={s} className="sans flex items-center gap-1.5 text-xs text-[var(--ink-soft)]">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: MODULE_STATUS_META[s].color }}
                  />
                  {mods.filter((m) => modules[m.module.slug] === s).length}{" "}
                  {MODULE_STATUS_META[s].label.toLowerCase()}
                </span>
              ))}
            </div>

            {DIVISIONS.map((course) => (
              <section key={course.id} className="mt-10">
                <h2 className="label border-b border-[var(--rule-strong)] pb-1.5">
                  {course.name}
                </h2>
                <ul className="mt-3">
                  {course.sections.flatMap((s) =>
                    s.modules.map((m) => {
                      const st = modules[m.slug] ?? "not-started";
                      return (
                        <li
                          key={m.slug}
                          className="flex items-baseline gap-3 border-b border-[var(--rule)] py-2"
                        >
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ background: MODULE_STATUS_META[st].color }}
                          />
                          <Link prefetch={false}
                            href={`/guide/${m.slug}`}
                            className="min-w-0 flex-1 truncate text-[0.97rem] hover:text-[var(--accent)]"
                          >
                            {m.title}
                          </Link>
                          <span className="label shrink-0">
                            {MODULE_STATUS_META[st].label}
                          </span>
                        </li>
                      );
                    })
                  )}
                </ul>
              </section>
            ))}

            <Backup />

            <button
              onClick={() => {
                if (
                  confirm(
                    "Clear all progress? This cannot be undone, unless you saved a copy to a file first."
                  )
                )
                  reset();
              }}
              className="sans mt-8 text-sm text-[var(--ink-faint)] hover:text-[var(--bad)]"
            >
              Clear all progress
            </button>
          </>
        )}
      </main>
    </>
  );
}

/**
 * Save progress to a file and load it back. Without an account, progress
 * lives in this browser's storage only, which clearing site data, a private
 * window or a new computer all lose. A file is a copy the reader keeps.
 */
function Backup() {
  const { modules, problems, restore } = useProgress();
  const [note, setNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const save = () => {
    const date = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify({ version: 1, saved: date, modules, problems }, null, 1)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `usapho-progress-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNote("Saved. Keep the file somewhere safe, then use Load to bring it back.");
  };

  const load = async (file: File) => {
    const saved = parseProgressFile(await file.text());
    if (!saved) {
      setNote(`${file.name} is not a progress file from this site.`);
      return;
    }
    restore(saved);
    const solved = Object.values(saved.problems).filter(
      (s) => s === "solved" || s === "reviewed"
    ).length;
    const lessons = Object.values(saved.modules).filter((s) => s !== "not-started").length;
    setNote(
      `Loaded ${solved} solved ${solved === 1 ? "problem" : "problems"} and ${lessons} ${
        lessons === 1 ? "lesson" : "lessons"
      } from ${file.name}, added to what was already here.`
    );
  };

  return (
    <section className="mt-12 border-t border-[var(--rule)] pt-6">
      <h2 className="label">Keep a copy</h2>
      <p className="sans mt-2 max-w-[36rem] text-sm text-[var(--ink-soft)]">
        Save your progress to a file, and load it back in another browser or after clearing
        this one. Loading adds to what is here and never undoes a solve.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} className="btn-plain">
          Save to a file
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="btn-plain">
          Load from a file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-hidden
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) load(file);
          }}
        />
      </div>
      <p role="status" className="sans mt-3 text-sm text-[var(--ink-soft)]">
        {note}
      </p>
    </section>
  );
}

function Stat({ label, value, of }: { label: string; value: string; of: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="tabular mt-1 text-3xl font-semibold text-[var(--ink-strong)]">
        {value}
        <span className="text-lg font-normal text-[var(--ink-faint)]"> / {of}</span>
      </dd>
    </div>
  );
}
