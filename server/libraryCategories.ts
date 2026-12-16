// Topic tags for podcast episodes. Names match the Drive video categories in
// scheduledLibrarySync.ts, so one filter row covers both library sections.

const TOPIC_RULES: Array<[string, string[]]> = [
  ["Autism", ["autism", "autistic"]],
  ["ADHD", ["adhd"]],
  ["Primitive Reflexes", ["reflex", "primitive"]],
  ["Speech & Language", ["speech"]],
  ["Sensory", ["sensory"]],
  ["Chiropractic Philosophy", ["innate", "intelligence"]],
  ["Neurology", ["nervous system", "neuro"]],
  ["Behavior", ["behavior", "behaviour"]],
  ["Regulation", ["regulation", "regulate"]],
  ["Genetics", ["genetics", "genetic"]],
  ["Nutrition & Gut", ["gut", "nutrition", "diet"]],
  ["Sleep", ["sleep"]],
  ["Anxiety & Stress", ["anxiety", "stress"]],
];

/** First matching topic for the text, or null. */
export function topicFor(text: string): string | null {
  const n = text.toLowerCase();
  for (const [topic, keywords] of TOPIC_RULES) {
    if (keywords.some(k => n.includes(k))) return topic;
  }
  return null;
}

/**
 * Podcast episodes: titles are usually guest quotes, so the title decides when
 * it names a topic, else the show notes do. Note every episode is about
 * regulation, so that topic only counts when the title itself names it.
 */
export function categorizeEpisode(title: string, description: string): string {
  const fromTitle = topicFor(title);
  if (fromTitle) return fromTitle;
  const fromNotes = topicFor(description);
  if (fromNotes && fromNotes !== "Regulation") return fromNotes;
  return "General";
}
