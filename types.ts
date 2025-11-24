export interface TutorInsight {
  question: string;
  answer: string;
  explanation: string;
  confidenceScore: number;
}

export interface AnalysisResult {
  insights: TutorInsight[];
}

export enum AppStatus {
  IDLE = 'IDLE',
  SELECTING_SCREEN = 'SELECTING_SCREEN',
  ACTIVE = 'ACTIVE',
  PROCESSING = 'PROCESSING',
  ERROR = 'ERROR'
}