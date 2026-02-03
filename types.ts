export enum SupportedLanguage {
  EN = 'en',
  AR = 'ar',
  FR = 'fr',
  IT = 'it',
}

export interface Translation {
  title: string;
  subtitle: string;
  encodeTab: string;
  decodeTab: string;
  dropFile: string;
  browse: string;
  processing: string;
  success: string;
  error: string;
  downloadAudio: string;
  downloadFile: string;
  playAudio: string;
  author: string;
  modeDescriptionEncode: string;
  modeDescriptionDecode: string;
  selectFile: string;
  noFileSelected: string;
  decodingInfo: string;
  reset: string;
}

export interface AppState {
  language: SupportedLanguage;
  mode: 'encode' | 'decode';
  isProcessing: boolean;
  progress: number;
  statusMessage: string;
  resultUrl: string | null;
  resultFileName: string | null;
  error: string | null;
}