export type Question = {
  id: string;
  room: string;
  body: string;
  votes: number;
  created_at: string;
};

export function isQuestion(value: unknown): value is Question {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.room === "string" &&
    typeof row.body === "string" &&
    typeof row.votes === "number" &&
    typeof row.created_at === "string"
  );
}

export function sortQuestions(questions: Question[]): Question[] {
  return [...questions].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    return a.created_at.localeCompare(b.created_at);
  });
}

export function upsertQuestion(questions: Question[], row: Question): Question[] {
  return sortQuestions([...questions.filter((question) => question.id !== row.id), row]);
}

export function mergeQuestions(server: Question[], local: Question[]): Question[] {
  const byId = new Map<string, Question>();
  for (const question of server) byId.set(question.id, question);
  for (const question of local) {
    const existing = byId.get(question.id);
    if (!existing || question.votes > existing.votes) byId.set(question.id, question);
  }
  return sortQuestions([...byId.values()]);
}

export function applyQuestionChange(questions: Question[], payload: unknown): Question[] {
  if (!payload || typeof payload !== "object") return questions;

  const change = payload as { eventType?: unknown; new?: unknown; old?: unknown };
  const eventType = change.eventType;
  if (eventType !== "INSERT" && eventType !== "UPDATE" && eventType !== "DELETE") return questions;

  switch (eventType) {
    case "INSERT":
    case "UPDATE":
      return isQuestion(change.new) ? upsertQuestion(questions, change.new) : questions;
    case "DELETE": {
      const oldRow = change.old;
      const id =
        oldRow && typeof oldRow === "object" && "id" in oldRow ? oldRow.id : undefined;
      return typeof id === "string" ? questions.filter((question) => question.id !== id) : questions;
    }
    default: {
      const unreachable: never = eventType;
      return unreachable;
    }
  }
}
