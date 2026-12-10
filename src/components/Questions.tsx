"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  rememberVotedId,
  subscribeVotedIds,
  votedIdsServerSnapshot,
  votedIdsSnapshot,
  type Question,
} from "@/lib/questions";

type QuestionsProps =
  | {
      mode: "phone";
      questions: Question[];
      onSubmit: (body: string) => Promise<string | null>;
      onUpvote: (id: string) => Promise<string | null>;
    }
  | {
      mode: "screen";
      questions: Question[];
    };

export function Questions(props: QuestionsProps) {
  switch (props.mode) {
    case "phone":
      return (
        <PhoneQuestions
          questions={props.questions}
          onSubmit={props.onSubmit}
          onUpvote={props.onUpvote}
        />
      );
    case "screen":
      return <ScreenQuestions questions={props.questions} />;
    default: {
      const unreachable: never = props;
      return unreachable;
    }
  }
}

function PhoneQuestions({
  questions,
  onSubmit,
  onUpvote,
}: {
  questions: Question[];
  onSubmit: (body: string) => Promise<string | null>;
  onUpvote: (id: string) => Promise<string | null>;
}) {
  const [draft, setDraft] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const votedKey = useSyncExternalStore(subscribeVotedIds, votedIdsSnapshot, votedIdsServerSnapshot);
  const votedIds = useMemo(
    () => new Set(votedKey.length === 0 ? [] : votedKey.split(",")),
    [votedKey],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    const message = await onSubmit(draft);
    setSubmitting(false);
    if (message) {
      setFormError(message);
      return;
    }
    setDraft("");
  }

  async function handleUpvote(id: string) {
    if (votedIds.has(id) || pendingId) return;
    setPendingId(id);
    const message = await onUpvote(id);
    setPendingId(null);
    if (message) {
      setFormError(message);
      return;
    }
    rememberVotedId(id);
  }

  return (
    <section className="flex flex-col gap-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label htmlFor="question" className="text-sm font-semibold tracking-wide text-white/70">
          Ask a question
        </label>
        <input
          id="question"
          value={draft}
          maxLength={200}
          placeholder="What should we talk about?"
          onChange={(event) => setDraft(event.target.value)}
          className="min-h-14 w-full rounded-2xl border border-white/10 bg-white/5 px-4 text-base text-white outline-none placeholder:text-white/30 focus:border-[#3ECF8E]"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-white/40">{draft.trim().length}/200</span>
          <button
            type="submit"
            disabled={submitting || draft.trim().length === 0}
            className="min-h-12 rounded-full bg-[#3ECF8E] px-5 text-base font-bold text-black disabled:opacity-40"
          >
            {submitting ? "Sending…" : "Send"}
          </button>
        </div>
        {formError ? <p className="text-sm text-red-300">{formError}</p> : null}
      </form>

      <ol className="flex flex-col gap-3">
        {questions.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-white/50">
            No questions yet. Be the first.
          </li>
        ) : (
          questions.map((question) => {
            const voted = votedIds.has(question.id);
            return (
              <li
                key={question.id}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3"
              >
                <button
                  type="button"
                  disabled={voted || pendingId === question.id}
                  onClick={() => void handleUpvote(question.id)}
                  className="flex min-h-14 min-w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-white/10 text-sm font-bold disabled:opacity-60"
                  aria-label={voted ? "Already upvoted" : `Upvote: ${question.body}`}
                >
                  <span aria-hidden="true">▲</span>
                  <span className="tabular-nums">{question.votes}</span>
                </button>
                <p className="pt-1 text-base leading-snug">{question.body}</p>
              </li>
            );
          })
        )}
      </ol>
    </section>
  );
}

function ScreenQuestions({ questions }: { questions: Question[] }) {
  const top = questions.slice(0, 5);

  return (
    <section className="flex h-full flex-col gap-4">
      <h2 className="text-sm font-bold tracking-[0.2em] text-[#3ECF8E] uppercase">Top questions</h2>
      <ol className="flex flex-1 flex-col gap-3">
        {top.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-white/15 px-4 py-8 text-lg text-white/50">
            No questions yet — scan and ask one.
          </li>
        ) : (
          top.map((question, index) => (
            <li
              key={question.id}
              className="flex items-start gap-4 rounded-2xl border border-white/10 bg-black/50 px-4 py-4"
            >
              <span className="text-3xl font-black tabular-nums text-[#3ECF8E]">{question.votes}</span>
              <p className="pt-1 text-xl leading-snug font-semibold">
                <span className="mr-2 text-white/40">{index + 1}.</span>
                {question.body}
              </p>
            </li>
          ))
        )}
      </ol>
    </section>
  );
}
