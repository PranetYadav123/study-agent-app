import { NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase';

type SaveConceptBody = {
  subject: string;
  concept: string;
  masteryLevel: string;
  overviewGist: string;
  deepDiveGist: string[];
  strongAreas: string[];
  weakAreas: string[];
  nextSteps: string[];
  notes: string;
};

const getErrorMessage = (error: unknown) => {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return 'Unknown error';
};

const validateBody = (body: any): body is SaveConceptBody => {
  return (
    body &&
    typeof body.subject === 'string' &&
    typeof body.concept === 'string' &&
    typeof body.masteryLevel === 'string' &&
    typeof body.overviewGist === 'string' &&
    Array.isArray(body.deepDiveGist) &&
    body.deepDiveGist.every((item: unknown) => typeof item === 'string') &&
    Array.isArray(body.strongAreas) &&
    body.strongAreas.every((item: unknown) => typeof item === 'string') &&
    Array.isArray(body.weakAreas) &&
    body.weakAreas.every((item: unknown) => typeof item === 'string') &&
    Array.isArray(body.nextSteps) &&
    body.nextSteps.every((item: unknown) => typeof item === 'string') &&
    typeof body.notes === 'string'
  );
};

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (!validateBody(body)) {
      return NextResponse.json(
        { error: 'Invalid request body. Expected subject, concept, masteryLevel, overviewGist, deepDiveGist, strongAreas, weakAreas, nextSteps, notes.' },
        { status: 400 }
      );
    }

    const supabase = createClient();

    const upsertPayload = {
      subject: body.subject,
      concept: body.concept,
      mastery_level: body.masteryLevel,
      overview_gist: body.overviewGist,
      deep_dive_gist: body.deepDiveGist,
      strong_areas: body.strongAreas,
      weak_areas: body.weakAreas,
      next_steps: body.nextSteps,
      notes: body.notes,
      last_updated: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('concepts')
      .upsert(upsertPayload as Record<string, unknown>, { onConflict: 'subject,concept' });

    if (error) {
      console.error('Supabase upsert error', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('app/api/save-concept/route POST error', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
