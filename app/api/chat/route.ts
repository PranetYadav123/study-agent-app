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

    if (!userMessage || !subject || !concept) {
      return NextResponse.json(
        {
          error: 'Missing required body properties: userMessage, subject, concept.',
        },
        { status: 400 }
      );
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from<ConceptRow>('concepts')
      .select('mastery_level,weak_areas,strong_areas,description')
      .eq('subject', subject)
      .eq('concept', concept)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Supabase query error', error);
      return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
    }

    const masteryLevel = data?.mastery_level?.toLowerCase() ?? 'basic';
    const effectiveMastery = ['advanced', 'intermediate', 'basic'].includes(masteryLevel)
      ? masteryLevel
      : 'basic';

    const weakAreas = formatAreas(data?.weak_areas);
    const strongAreas = formatAreas(data?.strong_areas);

    const promptParts = [
      `You are a knowledgeable study coach helping a student with ${subject}.`,
      `The student is asking about the concept: ${concept}.`,
      `Use the following mastery level as a guide: ${effectiveMastery}.`,
      'Provide a clear explanation, helpful examples, and concise guidance that matches the student’s current level of understanding.',
    ];

    if (data?.description) {
      promptParts.push(`Concept details: ${data.description}`);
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
      model: anthropic('claude-sonnet-4-20250514'),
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
