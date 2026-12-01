import { VisionAnalysisResult } from '../types';

export class TranslationService {
  private translations = new Map<string, string>();

  async translateKeywords(result: VisionAnalysisResult): Promise<Map<string, string>> {
    // Translations arrive in the first LLM response; this method never sends a request.
    const supplied = new Map<string, string>();
    result.translations?.forEach(({ en, zh }) => {
      supplied.set(en.trim().toLowerCase(), zh);
      this.translations.set(en, zh);
    });
    const keywords = new Set([
      ...(result.detection || []).map(item => item.keyword),
      ...result.keywords,
    ]);
    keywords.forEach(keyword => {
      const zh = supplied.get(keyword.trim().toLowerCase());
      if (zh) this.translations.set(keyword, zh);
    });
    return new Map(this.translations);
  }

  getTranslation(keyword: string): string {
    return this.translations.get(keyword) || keyword;
  }
}
export const translationService = new TranslationService();
