import Link from 'next/link';
import { createClient } from '../../lib/supabase';
import DashboardCards from './DashboardCards';

type ConceptRow = {
  subject: string;
  concept: string;
  mastery_level?: string | null;
  strong_areas?: string[] | string | null;
  weak_areas?: string[] | string | null;
  next_steps?: string[] | string | null;
  last_updated?: string | null;
};

const masteryScoreMap: Record<string, number> = {
  Strong: 4,
  Proficient: 3,
  Developing: 2,
  Introduced: 1,
  'In Progress': 0,
};

const getMasteryScore = (level?: string | null) => {
  if (!level) return 0;
  return masteryScoreMap[String(level).trim()] ?? 0;
};

const getUniqueSubjects = (concepts: ConceptRow[]) => {
  return new Set(concepts.map((concept) => concept.subject || 'Unknown')).size;
};

const getAverageMastery = (concepts: ConceptRow[]) => {
  if (concepts.length === 0) return 0;
  const total = concepts.reduce((sum, concept) => sum + getMasteryScore(concept.mastery_level), 0);
  return Math.round((total / (concepts.length * 4)) * 100);
};

const getErrorMessage = (error: unknown) => {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return 'Unknown error';
};

export default async function DashboardPage() {
  let concepts: ConceptRow[] = [];
  let loadError: string | null = null;

  try {
    const supabase = createClient();
    const { data, error } = await supabase.from('concepts').select('*');

    if (error) {
      console.error('Supabase query error', error);
      loadError = getErrorMessage(error);
    } else if (Array.isArray(data)) {
      concepts = data;
    }
  } catch (error: unknown) {
    console.error('Dashboard load error', error);
    loadError = getErrorMessage(error);
  }

  const totalConcepts = concepts.length;
  const uniqueSubjects = getUniqueSubjects(concepts);
  const averageMastery = getAverageMastery(concepts);

  return (
    <div suppressHydrationWarning className="min-h-screen bg-bg text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="text-lg font-semibold text-white">Study Agent</div>
          <nav className="flex items-center gap-3">
            <Link href="/" className="rounded-full px-4 py-2 text-sm text-slate-200 transition hover:bg-slate-800">
              Chat
            </Link>
            <Link href="/dashboard" className="rounded-full px-4 py-2 text-sm text-slate-200 transition hover:bg-slate-800">
              Dashboard
            </Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-3xl border border-slate-800 bg-slate-950/80 p-6 shadow-2xl shadow-black/20 backdrop-blur">
          <h1 className="text-3xl font-semibold text-white">Dashboard</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Review your studied concepts, mastery progress, and recent updates.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-lg shadow-black/10">
            <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Total concepts</p>
            <p className="mt-4 text-3xl font-semibold text-white">{totalConcepts}</p>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-lg shadow-black/10">
            <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Unique subjects</p>
            <p className="mt-4 text-3xl font-semibold text-white">{uniqueSubjects}</p>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-lg shadow-black/10">
            <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Average mastery</p>
            <p className="mt-4 text-3xl font-semibold text-white">{averageMastery}%</p>
          </div>
        </div>

        <div className="mt-8 rounded-3xl border border-slate-800 bg-slate-950/80 p-6 shadow-2xl shadow-black/20">
          <h2 className="text-xl font-semibold text-white">Concept library</h2>
          <p className="mt-2 text-sm text-slate-400">Expand a concept card to view strong areas, weak areas, and next steps.</p>
          <div className="mt-6">
            <DashboardCards concepts={concepts} />
          </div>
        </div>
      </div>
    </div>
  );
}
