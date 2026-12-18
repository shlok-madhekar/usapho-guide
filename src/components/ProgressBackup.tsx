"use client";

import { useRef, useState } from "react";
import { parseProgressFile, useProgress } from "@/lib/progress";

/**
 * Save progress to a file and load it back. Without an account, progress
 * lives in this browser's storage only, which clearing site data, a private
 * window or a new computer all lose. A file is a copy the reader keeps.
 */
export default function ProgressBackup() {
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
