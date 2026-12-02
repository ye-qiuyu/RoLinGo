import type { Detection } from '../types';

const normalize = (word: string) => word.trim().toLowerCase();

// Input AWS labels have already passed the existing similar-label filter.
export function selectWordCards(aws: Detection[], llm: string[]) {
  const ranked = [...aws].sort((a, b) => b.score - a.score).slice(0, 3);
  const awsWords = new Set(ranked.map(item => normalize(item.keyword)));
  // Filter the original LLM list once. Never refill removed duplicate cards.
  const keywords = llm.filter(word => !awsWords.has(normalize(word)));
  // LLM already returns at most five keywords. Remove only the lowest-ranked AWS cards.
  const detection = ranked.slice(0, Math.max(0, 7 - keywords.length));
  return { detection, keywords };
}
