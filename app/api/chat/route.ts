import { NextResponse } from 'next/server';
import { streamText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { createClient } from '../../../lib/supabase';

type ConceptRow = {
  mastery_level?: string | null;
  weak_areas?: string[] | string | null;
  strong_areas?: string[] | string | null;
  description?: string | null;
};

const formatAreas = (value: string[] | string | null | undefined) => {
  if (!value) return undefined;
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return value;
};

const getErrorMessage = (error: unknown) => {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return 'Unknown error';
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userMessage = String(body?.userMessage ?? '').trim();
    const subject = String(body?.subject ?? '').trim();
    const concept = String(body?.concept ?? '').trim();

    if (!userMessage) {
      return NextResponse.json(
        { error: 'Missing required body property: userMessage.' },
        { status: 400 }
      );
    }

    let masteryLevel = 'basic';
    let weakAreas: string | undefined;
    let strongAreas: string | undefined;
    let description: string | undefined;

    if (subject && concept) {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('concepts')
          .select('mastery_level,weak_areas,strong_areas,description')
          .eq('subject', subject)
          .eq('concept', concept)
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error('Supabase query error', error);
        } else if (data) {
          masteryLevel = String(data.mastery_level ?? 'basic').toLowerCase();
          weakAreas = formatAreas(data.weak_areas);
          strongAreas = formatAreas(data.strong_areas);
          description = data.description ?? undefined;
        }
      } catch (databaseError) {
        console.error('Supabase connection error', databaseError);
      }
    }

    const effectiveMastery = ['advanced', 'intermediate', 'basic'].includes(masteryLevel)
      ? masteryLevel
      : 'basic';

    const promptParts = ['You are a knowledgeable study coach helping a student.'];
    if (subject && concept) {
      promptParts.push(`The student is asking about the concept: ${concept} in ${subject}.`);
    } else {
      promptParts.push('The student asked a study question. Provide a helpful, easy-to-understand answer.');
    }
    promptParts.push(`Use the following mastery level as a guide: ${effectiveMastery}.`);
    promptParts.push('Provide a clear explanation, helpful examples, and concise guidance that matches the student’s current level of understanding.');

    if (description) {
      promptParts.push(`Concept details: ${description}`);
    }

    if (weakAreas) {
      promptParts.push(`Weak areas: ${weakAreas}`);
    }

    if (strongAreas) {
      promptParts.push(`Strong areas: ${strongAreas}`);
    }

    promptParts.push(`Student question: ${userMessage}`);
    promptParts.push('Answer in plain text. Do not include JSON or markdown metadata.');

    const prompt = promptParts.filter(Boolean).join('\n');

    const result = streamText({
      model: anthropic('claude-opus-4-1-20250805'),
      prompt,
      onError({ error: streamError }) {
        console.error('Anthropic stream error', streamError);
      },
    });

    return result.toTextStreamResponse();
  } catch (error: unknown) {
    console.error('app/api/chat/route POST error', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
