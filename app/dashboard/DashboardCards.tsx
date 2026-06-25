'use client';

import { useMemo, useState } from 'react';

type Concept = {
  subject: string;
  concept: string;
  mastery_level?: string | null;
  strong_areas?: string[] | string | null;
  weak_areas?: string[] | string | null;
  next_steps?: string[] | string | null;
  last_updated?: string | null;
};

const colorMap: Record<string, string> = {
  Physics: 'bg-blue-500',
  Biology: 'bg-emerald-500',
  Mathematics: 'bg-violet-500',
  'Computer Science': 'bg-orange-500',
  Chemistry: 'bg-red-500',
};

const masteryScoreMap: Record<string, number> = {
  Strong: 4,
  Proficient: 3,
  Developing: 2,
  Introduced: 1,
  'In Progress': 0,
};

const normalizeTags = (value: string[] | string | null | undefined) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  return value ? [value] : [];
};

const formatDate = (value?: string | null) => {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
};

const getMasteryLabel = (level?: string | null) => {
  if (!level) return 'Unknown';
  const normalized = String(level).trim();
  return normalized || 'Unknown';
};

const getProgressValue = (level?: string | null) => {
  const normalized = String(level ?? '').trim();
  return masteryScoreMap[normalized] ?? 0;
};

export default function DashboardCards({ concepts }: { concepts: Concept[] }) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const sortedConcepts = useMemo(
    () =>
      [...concepts].sort((a, b) => {
        const aTime = a.last_updated ? new Date(a.last_updated).getTime() : 0;
        const bTime = b.last_updated ? new Date(b.last_updated).getTime() : 0;
        return bTime - aTime;
      }),
    [concepts]
  );

  return (
    <div className="space-y-4">
      {sortedConcepts.map((concept, index) => {
        const strongAreas = normalizeTags(concept.strong_areas);
        const weakAreas = normalizeTags(concept.weak_areas);
        const nextSteps = normalizeTags(concept.next_steps);
        const score = getProgressValue(concept.mastery_level);
        const progressPct = Math.round((score / 4) * 100);
        const subjectColor = colorMap[concept.subject] ?? 'bg-slate-600';
        const masteryLabel = getMasteryLabel(concept.mastery_level);
        const expanded = expandedIndex === index;

        return (
          <div
            key={`${concept.subject}-${concept.concept}-${index}`}
            className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 shadow-lg shadow-black/20"
          >
            <button
              type="button"
              onClick={() => setExpandedIndex(expanded ? null : index)}
              className="w-full px-6 py-5 text-left"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold text-slate-100 ${subjectColor}`}>
                      {concept.subject || 'Untitled'}
                    </span>
                    <span className="text-xl font-semibold text-white">{concept.concept || 'Unnamed concept'}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1">{masteryLabel}</span>
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1">
                      Updated {formatDate(concept.last_updated)}
                    </span>
                  </div>
                </div>

                <div className="flex min-w-[220px] flex-col gap-2">
                  <div className="flex items-center justify-between text-sm text-slate-400">
                    <span>Progress</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-sky-500" style={{ width: `${progressPct}%` }} />
                  </div>
                </div>
              </div>
            </button>
            {expanded ? (
              <div className="border-t border-slate-800 bg-slate-950/90 px-6 py-5">
                <div className="space-y-4 text-sm text-slate-200">
                  <div>
                    <p className="mb-2 font-semibold text-white">Strong areas</p>
                    <div className="flex flex-wrap gap-2">
                      {strongAreas.length > 0 ? (
                        strongAreas.map((tag, tagIndex) => (
                          <span key={tagIndex} className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-300 ring-1 ring-emerald-500/30">
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500">None provided</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 font-semibold text-white">Weak areas</p>
                    <div className="flex flex-wrap gap-2">
                      {weakAreas.length > 0 ? (
                        weakAreas.map((tag, tagIndex) => (
                          <span key={tagIndex} className="rounded-full bg-red-500/15 px-3 py-1 text-red-300 ring-1 ring-red-500/30">
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500">None provided</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 font-semibold text-white">Next steps</p>
                    <div className="flex flex-wrap gap-2">
                      {nextSteps.length > 0 ? (
                        nextSteps.map((tag, tagIndex) => (
                          <span key={tagIndex} className="rounded-full bg-sky-500/15 px-3 py-1 text-sky-300 ring-1 ring-sky-500/30">
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500">None provided</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
