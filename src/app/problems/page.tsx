"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Nav from "@/components/Nav";
import BankProblem from "@/components/BankProblem";
import { DIVISIONS, allModules, Difficulty } from "@/lib/curriculum";
import {
  DIFFICULTY_ORDER,
  type BankProblem as BankProblemT,
  type Origin,
  byDifficulty,
  isSolvable,
} from "@/lib/problem-types";
import { TOTAL_PROBLEMS, TOTAL_SOLVABLE } from "@/lib/problem-counts";
import { useProgress } from "@/lib/progress";
import { matchesQuery } from "@/lib/search";

const FILTERS = ["all", "unsolved", "solved", "starred", "solvable"] as const;
type Filter = (typeof FILTERS)[number];

/**
 * Rendering every match at once puts tens of thousands of nodes on the page
 * and makes each filter click take seconds, so results come in pages.
 */
const PAGE_SIZE = 40;

/** every unit of both courses, in course order, for the Topic filter */
const ALL_SECTIONS = DIVISIONS.flatMap((d) =>
  d.sections.map((s) => ({
    id: s.id,
    // "Toolkit: Before You Start" reads as a topic without its subtitle
    title: s.title.split(":")[0],
    division: d.id,
    divisionName: d.name,
  }))
);

const ORIGIN_FILTERS: { key: Origin | "any"; label: string }[] = [
  { key: "any", label: "All sources" },
  { key: "original", label: "Written here" },
  { key: "exam", label: "Past exams" },
  { key: "textbook", label: "Textbooks" },
];

/**
 * The bank needs full statements and solutions, which is megabytes once every
 * lesson is filled in. Fetching the static file keeps it out of the JavaScript
 * bundle and lets the browser cache it between visits.
 */
function useAllProblems() {
  const [problems, setProblems] = useState<BankProblemT[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/problems.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("not found"))))
      .then((data: BankProblemT[]) => live && setProblems(data))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  return { problems, failed };
}

export default function ProblemsPage() {
  const { problems: statuses } = useProgress();
  const { problems: ALL, failed } = useAllProblems();
  const [query, setQuery] = useState("");
  const [division, setDivision] = useState<string>("any");
  // a unit of the course (Kinematics, Electrostatics...), narrower than a
  // division and wider than one lesson
  const [topic, setTopic] = useState<string>("any");
  const [difficulty, setDifficulty] = useState<Difficulty | "any">("any");
  const [origin, setOrigin] = useState<Origin | "any">("any");
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(PAGE_SIZE);
  // a problem drawn at random from the current filters, shown above the list
  const [pickedId, setPickedId] = useState<string | null>(null);
  const pickedRef = useRef<HTMLElement>(null);
  const focusPick = useRef(false);

  // The filters live in the URL as well, so a filtered list can be shared or
  // bookmarked, Back returns to it, and the header search can hand over ?q=
  // even when the bank is already open.
  const written = useRef<string | null>(null);
  const [readUrl, setReadUrl] = useState(false);

  const applyUrl = useCallback((search: string) => {
    if (search === written.current) return; // our own write coming back
    written.current = search;
    const params = new URLSearchParams(search);
    const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
      const value = params.get(key);
      return allowed.find((a) => a === value) ?? fallback;
    };
    setQuery(params.get("q") ?? "");
    setDivision(pick("division", DIVISIONS.map((d) => d.id), "any"));
    setTopic(pick("topic", ALL_SECTIONS.map((s) => s.id), "any"));
    setDifficulty(pick<Difficulty | "any">("difficulty", DIFFICULTY_ORDER, "any"));
    setOrigin(pick("origin", ORIGIN_FILTERS.map((o) => o.key), "any"));
    setFilter(pick("show", FILTERS, "all"));
    setReadUrl(true);
  }, []);

  useEffect(() => {
    // until the URL has been read, the filters are defaults and would erase it
    if (!readUrl) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query);
    if (division !== "any") params.set("division", division);
    if (topic !== "any") params.set("topic", topic);
    if (difficulty !== "any") params.set("difficulty", difficulty);
    if (origin !== "any") params.set("origin", origin);
    if (filter !== "all") params.set("show", filter);
    const search = params.toString();
    if (search === written.current) return;
    written.current = search;
    // replaceState, not router.replace: no navigation per keystroke, and
    // Next keeps useSearchParams in step with it
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }, [readUrl, query, division, topic, difficulty, origin, filter]);

  // any change to the filters starts the list again from the top, and drops
  // a random pick that may no longer match them
  useEffect(() => {
    setShown(PAGE_SIZE);
    setPickedId(null);
  }, [query, division, topic, difficulty, origin, filter]);

  // a topic from the other course would match nothing, so picking a division
  // clears it
  useEffect(() => {
    if (topic === "any" || division === "any") return;
    if (ALL_SECTIONS.find((s) => s.id === topic)?.division !== division) setTopic("any");
  }, [division, topic]);

  const moduleTitle = useMemo(() => {
    const map: Record<string, { title: string; division: string; section: string }> = {};
    for (const { module, division: d, section } of allModules())
      map[module.slug] = { title: module.title, division: d.id, section: section.id };
    return map;
  }, []);

  // problems.json lists the hand-written seed first and then each batch, so
  // in file order a module's problems are scattered and "Show more" grows
  // groups far above the reader. Course order, easiest first within a module,
  // keeps each group whole and adds new ones at the bottom.
  const ordered = useMemo(() => {
    if (!ALL) return null;
    const position = new Map(allModules().map(({ module }, i) => [module.slug, i]));
    const at = (slug: string) => position.get(slug) ?? Infinity;
    return [...ALL].sort((a, b) => at(a.module) - at(b.module) || byDifficulty(a, b));
  }, [ALL]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (ordered ?? []).filter((p) => {
      const status = statuses[p.id] ?? "none";
      const isSolved = status === "solved" || status === "reviewed";
      if (division !== "any" && moduleTitle[p.module]?.division !== division)
        return false;
      if (topic !== "any" && moduleTitle[p.module]?.section !== topic) return false;
      if (difficulty !== "any" && p.difficulty !== difficulty) return false;
      if (origin !== "any" && p.origin !== origin) return false;
      if (filter === "solved" && !isSolved) return false;
      if (filter === "unsolved" && isSolved) return false;
      if (filter === "starred" && !p.starred) return false;
      if (filter === "solvable" && !isSolvable(p)) return false;
      // each word may match a different field: "gauss sphere", "2024 rolling"
      if (
        q &&
        !matchesQuery(
          `${p.name} ${p.tags.join(" ")} ${p.source} ${moduleTitle[p.module]?.title ?? ""}`,
          q
        )
      )
        return false;
      return true;
    });
  }, [ordered, query, division, topic, difficulty, origin, filter, statuses, moduleTitle]);

  const page = useMemo(() => visible.slice(0, shown), [visible, shown]);

  // Random draws come from the matching problems not solved yet, and from the
  // ones that can be checked here when there are any, so the draw is something
  // to work on rather than a link to an exam PDF. Solving the pick keeps it on
  // screen (it is looked up by id), so its solution stays readable.
  const pool = useMemo(() => {
    const open = visible.filter((p) => {
      const s = statuses[p.id] ?? "none";
      return s !== "solved" && s !== "reviewed";
    });
    const checkable = open.filter(isSolvable);
    return checkable.length > 0
      ? { list: checkable, checkable: true }
      : { list: open, checkable: false };
  }, [visible, statuses]);
  const picked = useMemo(
    () => (pickedId ? (ALL ?? []).find((p) => p.id === pickedId) ?? null : null),
    [ALL, pickedId]
  );
  const pickRandom = () => {
    const choices =
      pool.list.length > 1 ? pool.list.filter((p) => p.id !== pickedId) : pool.list;
    if (choices.length === 0) return;
    focusPick.current = true;
    setPickedId(choices[Math.floor(Math.random() * choices.length)].id);
  };
  // move to the new card only after a press, so a keyboard or screen reader
  // user is taken to it, never on load
  useEffect(() => {
    if (!picked || !focusPick.current) return;
    focusPick.current = false;
    pickedRef.current?.focus();
    pickedRef.current?.scrollIntoView({ block: "nearest" });
  }, [picked]);

  const byModule = useMemo(() => {
    const groups = new Map<string, typeof visible>();
    for (const p of page) {
      const list = groups.get(p.module) ?? [];
      list.push(p);
      groups.set(p.module, list);
    }
    return Array.from(groups.entries());
  }, [page]);

  const solvedCount = Object.values(statuses).filter(
    (s) => s === "solved" || s === "reviewed"
  ).length;

  return (
    <>
      <Nav />
      <Suspense fallback={null}>
        <UrlParams onChange={applyUrl} />
      </Suspense>
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-10">
        <h1 className="text-3xl font-bold text-[var(--ink-strong)]">
          Problems
        </h1>
        <p className="mt-3 max-w-[34rem] text-[var(--ink-soft)]">
          {TOTAL_SOLVABLE.toLocaleString("en-US")} problems you can check here, plus past exam
          problems with links to the official archive. An answer within 2% of the key
          counts as correct, so 3 significant figures is enough.
        </p>
        <p className="sans mt-3 text-sm text-[var(--ink-faint)]">
          {solvedCount} of {TOTAL_PROBLEMS} solved
        </p>

        {/* filters */}
        <div className="mt-8 space-y-3 border-y border-[var(--rule)] py-4">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, topic, tag or source"
            aria-label="Search problems"
            className="w-full"
          />
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Select
              label="Division"
              value={division}
              onChange={setDivision}
              options={[
                { key: "any", label: "All divisions" },
                ...DIVISIONS.map((d) => ({ key: d.id, label: d.name })),
              ]}
            />
            <Select
              label="Topic"
              value={topic}
              onChange={setTopic}
              options={[
                { key: "any", label: "All topics" },
                ...ALL_SECTIONS.filter((s) => division === "any" || s.division === division).map(
                  (s) => ({
                    key: s.id,
                    label: division === "any" ? `${s.divisionName}: ${s.title}` : s.title,
                  })
                ),
              ]}
            />
            <Select
              label="Difficulty"
              value={difficulty}
              onChange={(v) => setDifficulty(v as Difficulty | "any")}
              options={[
                { key: "any", label: "Any difficulty" },
                ...DIFFICULTY_ORDER.map((d) => ({ key: d, label: d })),
              ]}
            />
            <Select
              label="Origin"
              value={origin}
              onChange={(v) => setOrigin(v as Origin | "any")}
              options={ORIGIN_FILTERS}
            />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {(
              [
                ["all", "All"],
                ["solvable", "Solvable here"],
                ["unsolved", "Unsolved"],
                ["solved", "Solved"],
                ["starred", "Starred"],
              ] as [Filter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`sans text-sm ${
                  filter === key
                    ? "font-medium text-[var(--ink-strong)] underline underline-offset-4"
                    : "text-[var(--ink-faint)] hover:text-[var(--ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {failed && (
          <div className="aside warn mt-8">
            <span className="aside-label">Could not load the problems</span>
            <p className="text-sm">Reload the page to try again.</p>
          </div>
        )}
        {!ALL && !failed && (
          <p className="mt-10 text-[var(--ink-soft)]">Loading problems.</p>
        )}
        {ALL && visible.length === 0 && (
          <p className="mt-10 text-[var(--ink-soft)]">
            Nothing matches those filters.
          </p>
        )}

        {ALL && visible.length > 0 && (
          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
            <p className="sans text-sm text-[var(--ink-faint)]">
              {visible.length} matching{" "}
              {visible.length === 1 ? "problem" : "problems"}
              {visible.length > shown && `, showing the first ${shown}`}
            </p>
            {pool.list.length > 0 && !picked && (
              <button type="button" onClick={pickRandom} className="btn-plain sans text-sm">
                Random problem
              </button>
            )}
          </div>
        )}

        {picked && (
          <section
            ref={pickedRef}
            tabIndex={-1}
            aria-labelledby="random-pick-heading"
            className="mt-6 border border-[var(--rule-strong)] px-4 pb-2 pt-3 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:px-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <h2 id="random-pick-heading" className="label">
                Picked at random from {pool.list.length} unsolved
                {pool.checkable ? " you can check here" : ""}
              </h2>
              <span className="sans flex gap-4 text-sm">
                {pool.list.length > 1 && (
                  <button type="button" onClick={pickRandom} className="link">
                    Another
                  </button>
                )}
                <button type="button" onClick={() => setPickedId(null)} className="link">
                  Done
                </button>
              </span>
            </div>
            <BankProblem key={picked.id} problem={picked} />
          </section>
        )}

        {byModule.map(([slug, list]) => (
          <section key={slug} className="mt-10">
            <h2 className="label border-b border-[var(--rule-strong)] pb-1.5">
              {moduleTitle[slug]?.title ?? slug}
            </h2>
            <div className="mt-1">
              {list.map((p: BankProblemT, i: number) => (
                <BankProblem key={p.id} problem={p} index={i + 1} />
              ))}
            </div>
          </section>
        ))}

        {ALL && visible.length > shown && (
          <button
            onClick={() => setShown((n) => n + PAGE_SIZE * 2)}
            className="btn-plain mt-8"
          >
            Show more
          </button>
        )}
      </main>
    </>
  );
}

/**
 * Reports the query string whenever it changes. Reading it suspends during
 * prerendering, so it sits in its own Suspense boundary and renders nothing,
 * leaving the rest of the page in the static HTML.
 */
function UrlParams({ onChange }: { onChange: (search: string) => void }) {
  const search = useSearchParams().toString();
  useEffect(() => onChange(search), [search, onChange]);
  return null;
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { key: string; label: string }[];
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o.key} value={o.key}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
