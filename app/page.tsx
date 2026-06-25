'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

type Message = {
  role: 'user' | 'assistant';
  text: string;
  subject?: string;
  concept?: string;
  saveEnabled?: boolean;
};

const initialMessages: Message[] = [
  {
    role: 'assistant',
    text: 'Hi! Send a study question and I can help you learn it. I will also detect the subject and concept for you.',
  },
];

const buildPayload = (message: Message) => ({
  subject: message.subject ?? '',
  concept: message.concept ?? '',
  masteryLevel: 'basic',
  overviewGist: message.text,
  deepDiveGist: [message.text],
  strongAreas: [],
  weakAreas: [],
  nextSteps: [],
  notes: '',
});

export default function Page() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [pendingSave, setPendingSave] = useState<Record<number, boolean>>({});
  const streamControllerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);

  const lastMessage = messages[messages.length - 1];
  const lastAssistantIndex = useMemo(
    () => messages.map((message, index) => (message.role === 'assistant' ? index : -1)).filter((index) => index >= 0).pop(),
    [messages]
  );

  useEffect(() => {
    return () => {
      if (streamControllerRef.current) {
        streamControllerRef.current.cancel();
      }
    };
  }, []);

  const sendMessage = async () => {
    if (!inputValue.trim() || isSending) {
      return;
    }

    setError('');
    setIsSending(true);

    const userMessageText = inputValue.trim();
    setInputValue('');

    setMessages((current) => [...current, { role: 'user', text: userMessageText }]);

    try {
      const detectResponse = await fetch('/api/detect-concept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userMessage: userMessageText }),
      });

      if (!detectResponse.ok) {
        throw new Error('Failed to detect concept');
      }

      const detection = await detectResponse.json();
      const subject = String(detection.subject ?? '').trim();
      const concept = String(detection.concept ?? '').trim();

      const assistantPlaceholder: Message = {
        role: 'assistant',
        text: '',
        subject,
        concept,
        saveEnabled: false,
      };

      setMessages((current) => [...current, assistantPlaceholder]);

      const chatResponse = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userMessage: userMessageText, subject, concept }),
      });

      if (!chatResponse.ok) {
        const errorText = await chatResponse.text();
        throw new Error(errorText || 'Chat request failed');
      }

      if (!chatResponse.body) {
        throw new Error('No response body from chat');
      }

      const reader = chatResponse.body.getReader();
      streamControllerRef.current = reader;
      const decoder = new TextDecoder();
      let assistantText = '';
      let done = false;

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          assistantText += decoder.decode(value, { stream: true });
          setMessages((current) => {
            const copy = [...current];
            const lastIndex = copy.length - 1;
            if (copy[lastIndex]?.role === 'assistant') {
              copy[lastIndex] = { ...copy[lastIndex], text: assistantText };
            }
            return copy;
          });
        }
      }

      setMessages((current) => {
        const copy = [...current];
        const lastIndex = copy.length - 1;
        if (copy[lastIndex]?.role === 'assistant') {
          copy[lastIndex] = {
            ...copy[lastIndex],
            text: assistantText,
            saveEnabled: Boolean(subject && concept),
          };
        }
        return copy;
      });
    } catch (err) {
      console.error(err);
      setError('Unable to send the message. Please try again.');
    } finally {
      setIsSending(false);
      streamControllerRef.current = null;
    }
  };

  const saveProgress = async (index: number) => {
    const assistantMessage = messages[index];
    if (!assistantMessage || !assistantMessage.subject || !assistantMessage.concept) return;

    try {
      const payload = buildPayload(assistantMessage);
      const response = await fetch('/api/save-concept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error('Save failed');
      }

      setPendingSave((current) => ({ ...current, [index]: true }));
    } catch (err) {
      console.error(err);
      setError('Unable to save progress.');
    }
  };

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
      <main className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-3xl border border-slate-800 bg-slate-950/80 p-6 shadow-2xl shadow-black/20 backdrop-blur">
          <h1 className="text-3xl font-semibold text-white">Study Agent</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Send a study question and I’ll detect the subject and concept, then provide a streamed answer.
          </p>
        </div>

        <div className="flex-1 overflow-hidden rounded-3xl border border-slate-800 bg-slate-950/80 shadow-lg shadow-black/15">
          <div className="max-h-[68vh] overflow-y-auto px-6 py-6">
            <div className="space-y-4">
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-3xl border px-5 py-4 shadow-sm ${
                      message.role === 'user'
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-700 bg-slate-800 text-slate-100'
                    }`}
                  >
                    {message.role === 'assistant' && message.subject && message.concept ? (
                      <div className="mb-3 flex flex-wrap gap-2 text-xs text-slate-400">
                        <span className="rounded-full bg-slate-700 px-2 py-1">Subject: {message.subject}</span>
                        <span className="rounded-full bg-slate-700 px-2 py-1">Concept: {message.concept}</span>
                      </div>
                    ) : null}
                    <p className="whitespace-pre-wrap text-sm leading-7">{message.text || '...'}</p>
                    {message.role === 'assistant' && message.saveEnabled ? (
                      <button
                        type="button"
                        onClick={() => saveProgress(index)}
                        className="mt-4 inline-flex items-center rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-500"
                      >
                        {pendingSave[index] ? 'Saved' : 'Save progress'}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-800 bg-slate-950/90 px-6 py-5">
            {error ? <p className="mb-3 text-sm text-rose-400">{error}</p> : null}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <textarea
                rows={2}
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Type your study question..."
                className="min-h-[80px] w-full resize-none rounded-3xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
              <button
                type="button"
                onClick={sendMessage}
                disabled={isSending}
                className="inline-flex h-12 items-center justify-center rounded-3xl bg-sky-600 px-6 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-700"
              >
                {isSending ? 'Sending...' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
