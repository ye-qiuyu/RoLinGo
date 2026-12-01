export interface Detection {
  location: { left: number; top: number; width: number; height: number };
  keyword: string;
  score: number;
}

export type Role = 'Robot' | 'RealPerson' | 'ProProfessor' | 'SmallTalker' | 'FunnyBone';
export type ReplyAngle = 'action' | 'environment' | 'detail';
export interface RoleReply {
  angle: ReplyAngle;
  description: string;
}
export type RoleReplies = Record<Role, RoleReply[]>;
export interface TranslatedKeyword {
  en: string;
  zh: string;
}

export interface VisionAnalysisResult {
  description: string;
  keywords: string[];
  scene: string;
  detection?: Detection[];
  translations?: TranslatedKeyword[];
  roleReplies?: RoleReplies;
}
export type AnalysisResult = VisionAnalysisResult;

export interface RoleConfig {
  style: string;
  requirements: string[];
  example: string;
}
export interface VisionResponse { role?: Role }
