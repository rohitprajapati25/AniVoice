import { GoogleGenAI, Modality, Type } from "@google/genai";
import { AnalysisResult } from "../types";

const API_KEY = process.env.API_KEY || '';

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: API_KEY });

// System instruction for the analysis model
const ANALYSIS_SYSTEM_INSTRUCTION = `
You are an advanced Multilingual Anime Story & Voice Generation AI.
Your task is to take the user's input (which may be a rough story idea or a partial script) and REWRITE it into a high-quality, professional anime script.
1. Detect the language.
2. Optimize the script: Improve dialogue, pacing, and emotional impact.
3. Provide detailed visual directives for every scene, including camera movement and smooth transitions (e.g., fade to black, whip pan, dissolve).
4. Extract the exact narration or dialogue line for each scene to be spoken.
5. Identify the speaker for each line.
6. Return the result strictly in JSON format matching the schema provided.
`;

export const analyzeScript = async (script: string): Promise<AnalysisResult> => {
  if (!API_KEY) throw new Error("API Key is missing");

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: script,
    config: {
      systemInstruction: ANALYSIS_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          detectedLanguage: { type: Type.STRING },
          recommendedVoiceStyle: {
            type: Type.OBJECT,
            properties: {
              gender: { type: Type.STRING },
              tone: { type: Type.STRING },
              emotion: { type: Type.STRING },
              speed: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ["gender", "tone", "emotion", "speed", "reason"]
          },
          finalScript: { type: Type.STRING, description: "The optimized, professionally rewritten version of the story/script suitable for TTS." },
          voiceSettings: {
            type: Type.OBJECT,
            properties: {
              pitch: { type: Type.STRING },
              speed: { type: Type.STRING },
              emotion: { type: Type.STRING },
              clarity: { type: Type.STRING },
            },
            required: ["pitch", "speed", "emotion", "clarity"]
          },
          animeVisualDirection: {
            type: Type.OBJECT,
            properties: {
              style: { type: Type.STRING },
              characters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    appearance: { type: Type.STRING },
                    outfit: { type: Type.STRING },
                    personality: { type: Type.STRING },
                    traits: { type: Type.STRING },
                  },
                  required: ["name", "appearance", "outfit", "personality", "traits"]
                }
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timestamp: { type: Type.STRING },
                    visual: { type: Type.STRING },
                    camera: { type: Type.STRING },
                    action: { type: Type.STRING },
                    style: { type: Type.STRING },
                    emotionalTone: { type: Type.STRING },
                    lighting: { type: Type.STRING },
                    narration: { type: Type.STRING },
                    speaker: { type: Type.STRING },
                    transition: { type: Type.STRING, description: "Suggested transition to the next scene (e.g., Fade to Black, Cut, Dissolve)" },
                  },
                  required: ["timestamp", "visual", "camera", "action", "style", "emotionalTone", "lighting", "narration", "speaker", "transition"]
                }
              }
            },
            required: ["style", "characters", "scenes"]
          }
        },
        required: ["detectedLanguage", "recommendedVoiceStyle", "finalScript", "voiceSettings", "animeVisualDirection"]
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No analysis data received.");
  return JSON.parse(text) as AnalysisResult;
};

export const generateSpeech = async (text: string, voiceName: string = 'Puck'): Promise<string> => {
  if (!API_KEY) throw new Error("API Key is missing");
  if (!text.trim()) return "";

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: {
      parts: [{ text: text }],
    },
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio data generated.");
  return base64Audio;
};

export const generateAnimeImage = async (
  style: string, 
  sceneDescription: string,
  action?: string,
  actionStyle?: string,
  lighting?: string,
  emotion?: string
): Promise<string> => {
  if (!API_KEY) throw new Error("API Key is missing");

  const promptParts = [
    `Anime Art Style: ${style}`,
    `Scene: ${sceneDescription}`,
    action ? `Action: ${action}` : '',
    actionStyle ? `Style: ${actionStyle}` : '',
    lighting ? `Lighting: ${lighting}` : '',
    emotion ? `Mood: ${emotion}` : '',
    'High quality, masterpiece, 8k resolution, cinematic lighting, detailed background'
  ];

  // Join non-empty parts with periods
  const prompt = promptParts.filter(Boolean).join('. ');

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { text: prompt },
      ],
    },
  });

  // Iterate parts to find the image
  for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
          return part.inlineData.data;
      }
  }

  throw new Error("No image data generated.");
};
