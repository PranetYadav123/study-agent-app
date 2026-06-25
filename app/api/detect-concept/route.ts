import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';

const getErrorMessage = (error: unknown) => {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return 'Unknown error';
};

const extractJsonObject = (text: string) => {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userMessage = String(body?.userMessage ?? '').trim();

    if (!userMessage) {
      return NextResponse.json(
        { error: 'Missing required body property: userMessage.' },
        { status: 400 }
      );
    }

    const prompt = `Extract the study subject and concept from the following message. Return only a JSON object with fields subject and concept. If the message is not about studying a concept, return {"subject":"","concept":""}.

Message: ${userMessage}`;

    const result = await generateText({
      model: anthropic('claude-haiku-4-5-20251001'),
      prompt,
    });

    const text = String(result.text ?? '').trim();
    const parsed = extractJsonObject(text);

    if (
      parsed &&
      typeof parsed.subject === 'string' &&
      typeof parsed.concept === 'string'
    ) {
      return NextResponse.json({
        subject: parsed.subject,
        concept: parsed.concept,
      });
    }

    return NextResponse.json({ subject: '', concept: '' });
  } catch (error: unknown) {
    console.error('app/api/detect-concept/route POST error', error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
