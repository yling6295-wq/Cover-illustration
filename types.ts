
export interface PaperData {
  title: string;
  authors: string;
  journal: string;
  abstract: string;
}

export interface GeneratedCover {
  imageUrl: string;
  promptUsed: string;
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  GENERATING_IMAGE = 'GENERATING_IMAGE',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export type ImageModelType = 'gemini-2.5-flash-image' | 'gemini-3-pro-image-preview' | 'imagen-3.0-generate-001';
