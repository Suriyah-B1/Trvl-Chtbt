"use client";

import { FormEvent, useState, useSyncExternalStore } from 'react';

type InteractionOption = {
  value: string;
  label: string;
  icon?: string;
};

type DestinationCard = {
  id: string;
  name: string;
  location: string;
  description: string;
  matching_interests: string[];
  match_highlights: string[];
  climate_suitability?: 'suitable' | 'mixed' | 'challenging' | 'insufficient_data';
  climate_factors?: string[];
};

type Interaction = {
  type: 'single_select' | 'multi_select' | 'date_range' | 'number' | 'budget' | 'confirmation' | 'text' | 'destination_cards';
  field: string;
  prompt: string;
  options?: InteractionOption[];
  cards?: DestinationCard[];
  min?: number;
  max?: number;
  step?: number;
  minDate?: string;
  maxDate?: string;
  currency?: string;
};

type ItineraryDay = {
  day: number;
  title: string;
  focus: string;
  details: string[];
};

type ItineraryPlan = {
  destination: string;
  summary: string;
  overview: string;
  trip_length_days: number;
  days: ItineraryDay[];
  highlights: string[];
  pace?: string;
  budget?: string;
  hotel_vibe?: string;
  traveler_type?: string;
  dietary_preferences?: string[];
};

type Message = {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  interaction?: Interaction | null;
  itinerary?: ItineraryPlan | null;
};

const SESSION_KEY = 'travel-consultant-session-id';

const emptySubscribe = () => () => {};

function getSessionSnapshot(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  let id = window.localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function getServerSnapshot(): string | null {
  return null;
}

let messageIdCounter = 0;
function getNextMessageId(): number {
  messageIdCounter += 1;
  return Date.now() * 1000 + messageIdCounter;
}

const initialMessages: Message[] = [
  {
    id: 1,
    role: 'assistant',
    text: 'Hi! I can help plan a thoughtful trip. Tell me where you want to go and what kind of experience you enjoy.',
  },
];

export default function HomePage() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const sessionId = useSyncExternalStore(emptySubscribe, getSessionSnapshot, getServerSnapshot);
  const [isSending, setIsSending] = useState(false);
  const [activeInteraction, setActiveInteraction] = useState<Interaction | null>(null);
  const [multiSelection, setMultiSelection] = useState<string[]>([]);
  const [dateSelection, setDateSelection] = useState({ startDate: '', endDate: '' });
  const [serverState, setServerState] = useState<Record<string, unknown>>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const trimmed = input.trim();
    if (!trimmed || !sessionId || isSending) {
      return;
    }

    const userMessage: Message = {
      id: getNextMessageId(),
      role: 'user',
      text: trimmed,
    };

    setMessages((existing) => [...existing, userMessage]);
    setInput('');
    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: trimmed,
          sessionId,
        }),
      });

      const payload = await response.json();
      const assistantMessage: Message = {
        id: getNextMessageId(),
        role: 'assistant',
        text: payload.message ?? 'Got it — I’ve updated your trip details.',
        interaction: payload.interaction ?? null,
        itinerary: payload.itinerary ?? null,
      };

      setMessages((existing) => [...existing, assistantMessage]);
      setActiveInteraction(payload.interaction ?? null);
      setMultiSelection([]);
      setDateSelection({ startDate: '', endDate: '' });
      setServerState(payload.state ?? {});
    } catch {
      setMessages((existing) => [
        ...existing,
        {
          id: getNextMessageId(),
          role: 'assistant',
          text: 'I couldn’t safely process that message. I kept the current trip details unchanged.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const submitSelection = async (selection: unknown) => {
    if (!sessionId || !activeInteraction) {
      return;
    }

    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          interaction: activeInteraction,
          selection,
        }),
      });

      const payload = await response.json();
      const assistantMessage: Message = {
        id: getNextMessageId(),
        role: 'assistant',
        text: payload.message ?? 'I’ve updated that selection.',
        interaction: payload.interaction ?? null,
        itinerary: payload.itinerary ?? null,
      };

      setMessages((existing) => [...existing, assistantMessage]);
      setActiveInteraction(payload.interaction ?? null);
      setMultiSelection([]);
      setDateSelection({ startDate: '', endDate: '' });
      setServerState(payload.state ?? {});
    } catch {
      setMessages((existing) => [...existing, {
        id: getNextMessageId(),
        role: 'assistant',
        text: 'I couldn’t safely apply that selection. The current trip details are unchanged.',
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const renderInteraction = () => {
    if (!activeInteraction) {
      return null;
    }

    const { type, prompt, options = [], cards = [] } = activeInteraction;

    return (
      <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
        <p className="mb-3 text-sm text-slate-200">{prompt}</p>

        {type === 'single_select' && (
          <div className="grid grid-cols-2 gap-2">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => submitSelection(option.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-left text-sm text-slate-100 transition hover:border-cyan-400 hover:bg-slate-800"
              >
                {option.icon ? `${option.icon} ` : ''}{option.label}
              </button>
            ))}
          </div>
        )}

        {type === 'multi_select' && (
          <div>
            <div className="grid grid-cols-2 gap-2">
              {options.map((option) => {
                const isSelected = multiSelection.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setMultiSelection((current) => isSelected
                      ? current.filter((value) => value !== option.value)
                      : [...current, option.value])}
                    className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                      isSelected
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-700 bg-slate-900 text-slate-100 hover:border-cyan-400 hover:bg-slate-800'
                    }`}
                  >
                    {option.icon ? `${option.icon} ` : ''}{option.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={multiSelection.length === 0 || isSending}
              onClick={() => submitSelection(multiSelection)}
              className="mt-3 w-full rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        )}

        {type === 'destination_cards' && (
          <div className="grid gap-3">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => submitSelection(card.id)}
                className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-left transition hover:border-cyan-400 hover:bg-slate-800"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-100">{card.name}</p>
                    <p className="mt-1 text-xs uppercase tracking-wide text-cyan-300">{card.location}</p>
                  </div>
                  <span className="text-xs text-slate-400">View option</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">{card.description}</p>
                {card.match_highlights.length > 0 && (
                  <p className="mt-3 text-xs text-slate-400">{card.match_highlights.join(' · ')}</p>
                )}
                {card.climate_suitability && (
                  <p className="mt-2 text-xs text-cyan-200">
                    Climate fit: {card.climate_suitability.replace('_', ' ')}
                    {card.climate_factors?.[0] ? ` · ${card.climate_factors[0]}` : ''}
                  </p>
                )}
              </button>
            ))}
            {cards.length === 0 && <p className="text-sm text-slate-400">No destinations match every constraint yet.</p>}
          </div>
        )}

        {type === 'confirmation' && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => submitSelection('yes')}
              className="flex-1 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => submitSelection('no')}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-100"
            >
              No
            </button>
          </div>
        )}

        {type === 'number' && (
          <div className="flex gap-3">
            <input
              type="number"
              min={activeInteraction.min ?? 1}
              max={activeInteraction.max ?? 365}
              step={activeInteraction.step ?? 1}
              defaultValue={activeInteraction.min ?? 1}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
              onBlur={(event) => submitSelection(Number(event.target.value))}
            />
          </div>
        )}

        {type === 'date_range' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-400">
              Start date
              <input
                type="date"
                min={activeInteraction.minDate}
                max={activeInteraction.maxDate}
                value={dateSelection.startDate}
                onChange={(event) => setDateSelection((current) => ({ ...current, startDate: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
              />
            </label>
            <label className="text-xs text-slate-400">
              End date
              <input
                type="date"
                min={activeInteraction.minDate}
                max={activeInteraction.maxDate}
                value={dateSelection.endDate}
                onChange={(event) => setDateSelection((current) => ({ ...current, endDate: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
              />
            </label>
            <button
              type="button"
              disabled={!dateSelection.startDate || !dateSelection.endDate || isSending}
              onClick={() => submitSelection(dateSelection)}
              className="sm:col-span-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        )}

        {type === 'budget' && (
          <div className="grid grid-cols-2 gap-2">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => submitSelection(option.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-left text-sm text-slate-100 transition hover:border-cyan-400 hover:bg-slate-800"
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        {type === 'text' && (
          <input
            type="text"
            placeholder="Type here"
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                const value = (event.target as HTMLInputElement).value.trim();
                if (value) {
                  submitSelection(value);
                }
              }
            }}
          />
        )}
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col p-4 md:p-8">
        <header className="mb-6 flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">Travel consultant</p>
            <h1 className="mt-2 text-2xl font-semibold">Trip planning assistant</h1>
          </div>
          <div className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-200">
            Foundation phase
          </div>
        </header>

        <section className="grid flex-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="flex min-h-[640px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-2xl shadow-slate-950/30">
            <div className="border-b border-slate-800 bg-slate-900/80 px-4 py-3">
              <p className="text-sm font-medium text-slate-200">Conversation</p>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-slate-950/40 p-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-6 ${
                      message.role === 'user'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'border border-slate-700 bg-slate-900 text-slate-100'
                    }`}
                  >
                    {message.text}
                    {message.itinerary && (
                      <div className="mt-4 rounded-xl border border-cyan-500/30 bg-slate-950/60 p-3 text-left text-xs text-slate-200">
                        <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-cyan-300">Trip plan</p>
                        <p className="font-semibold text-cyan-200">{message.itinerary.destination}</p>
                        <p className="mt-1 text-slate-300">{message.itinerary.summary}</p>
                        <p className="mt-2 text-slate-400">{message.itinerary.overview}</p>
                        <ul className="mt-3 space-y-1 text-slate-300">
                          {message.itinerary.highlights.map((highlight) => (
                            <li key={highlight}>• {highlight}</li>
                          ))}
                        </ul>
                        <div className="mt-3 space-y-2">
                          {message.itinerary.days.map((day) => (
                            <div key={day.day} className="rounded-lg border border-slate-700 bg-slate-900/80 p-2">
                              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Day {day.day}</p>
                              <p className="mt-1 font-medium text-slate-100">{day.title}</p>
                              <p className="mt-1 text-slate-300">{day.focus}</p>
                              <ul className="mt-2 space-y-1 text-slate-300">
                                {day.details.map((detail) => (
                                  <li key={`${day.day}-${detail}`} className="list-disc pl-4">{detail}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {renderInteraction()}
            </div>

            <form onSubmit={handleSubmit} className="border-t border-slate-800 bg-slate-900/90 p-4">
              <div className="flex gap-3">
                <input
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Describe your trip..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  aria-label="Describe your trip"
                />
                <button
                  type="submit"
                  disabled={isSending || !sessionId}
                  className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </div>

          <aside className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-violet-300">Debug panel</p>
            <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-4">
              <p className="text-sm font-medium text-slate-200">Planning state</p>
              <pre className="mt-3 overflow-x-auto text-xs leading-6 text-slate-300">
{JSON.stringify(serverState, null, 2)}
              </pre>
            </div>

            <div className="mt-6 space-y-3">
              <p className="text-sm font-medium text-slate-200">Current phase</p>
              <div className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-slate-300">
                Trip discovery
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
