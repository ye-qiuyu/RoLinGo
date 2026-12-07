import { API_BASE_URL } from '../config/api';
import { selectWordCards } from '../utils/selectWordCards';
import { Detection, Role, RoleReplies, TranslatedKeyword, VisionAnalysisResult } from '../types';

const SIMILAR_KEYWORDS_GROUPS = [
  ['Adult', 'Person', 'Human', 'Female', 'Woman', 'Girl', 'Lady', 'Male', 'Man', 'Boy', 'Gentleman'],
  ['Weapon', 'Gun', 'Rifle', 'Firearm'],
  ['Building', 'House', 'Room', 'Indoor'],
];

const filterSimilarKeywords = (items: Detection[]): Detection[] => {
  let result = [...items];
  SIMILAR_KEYWORDS_GROUPS.forEach(group => {
    const matching = result.filter(item => group.includes(item.keyword));
    if (matching.length > 1) {
      const best = matching.reduce((a, b) => a.score > b.score ? a : b);
      result = result.filter(item => !matching.includes(item) || item === best);
    }
  });
  return result.filter(item => item.keyword.toLowerCase() !== 'person');
};

interface VisionResponse {
  error?: string;
  details?: string;
  detection: Detection[];
  optimized: { description: string; keywords: string[]; scene: string };
  translations: TranslatedKeyword[];
  roleReplies: RoleReplies;
}
const roleIds: Role[] = ['Robot', 'RealPerson', 'ProProfessor', 'Poet', 'FunnyBone'];

async function requestAnalysis(image: string): Promise<VisionAnalysisResult> {
  const response = await fetch(`${API_BASE_URL}/api/vision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image }),
  });
  const result: VisionResponse = await response.json();
  if (!response.ok) throw new Error(result.details || result.error || `服务器错误 (${response.status})`);
  if (!result.optimized || !result.roleReplies || !Array.isArray(result.translations) ||
      roleIds.some(role => !Array.isArray(result.roleReplies[role]) || result.roleReplies[role].length !== 3 || result.roleReplies[role].some(reply => typeof reply.translation !== 'string' || !reply.translation.trim()))) {
    throw new Error('服务器未返回完整的 15 条角色回复');
  }
  const { detection, keywords } = selectWordCards(filterSimilarKeywords(result.detection || []), result.optimized.keywords);
  return {
    description: result.roleReplies.RealPerson[0].description,
    keywords,
    scene: result.optimized.scene,
    detection,
    translations: result.translations,
    roleReplies: result.roleReplies,
  };
}

// Reuse an in-flight upload when React StrictMode runs the effect twice.
const inFlight = new Map<string, Promise<VisionAnalysisResult>>();
export function analyzeImage(image: string): Promise<VisionAnalysisResult> {
  const existing = inFlight.get(image);
  if (existing) return existing;
  const request = requestAnalysis(image).finally(() => inFlight.delete(image));
  inFlight.set(image, request);
  return request;
}
