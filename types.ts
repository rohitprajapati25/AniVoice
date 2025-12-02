

export interface VoiceStyle {
  gender: string;
  tone: string;
  emotion: string;
  speed: string;
  reason: string;
}

export interface VoiceSettings {
  pitch: string;
  speed: string;
  emotion: string;
  clarity: string;
}

export interface CharacterDesign {
  name: string;
  appearance: string;
  outfit: string;
  personality: string;
  traits: string;
}

export interface Scene {
  timestamp: string;
  visual: string;
  camera: string;
  action: string;
  style: string;
  emotionalTone: string;
  lighting: string;
  narration: string;
  speaker: string;
  transition: string;
}

export interface AnimeDirection {
  style: string;
  characters: CharacterDesign[];
  scenes: Scene[];
}

export interface AnalysisResult {
  detectedLanguage: string;
  recommendedVoiceStyle: VoiceStyle;
  finalScript: string;
  voiceSettings: VoiceSettings;
  animeVisualDirection: AnimeDirection;
}

export interface SceneAsset {
  image?: string;
  audio?: string;
  audioBuffer?: AudioBuffer;
  error?: string;
}

export enum ProcessingState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  GENERATING_ASSETS = 'GENERATING_ASSETS',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}