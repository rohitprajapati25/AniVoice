import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Wand2, AlertCircle } from './components/Icons';
import { analyzeScript, generateSpeech, generateAnimeImage } from './services/geminiService';
import { decodeBase64, decodeAudioData, applyAudioEffects, AudioEffectType } from './services/audioUtils';
import { AnalysisResult, ProcessingState, SceneAsset, CharacterDesign } from './types';
import { AnalysisDisplay } from './components/AnalysisDisplay';

const SAMPLE_TEXT = "In a neon-lit Tokyo alleyway (cyberpunk style), a rogue android named Kael realizes he has feelings. He looks at his metallic hand, rain dripping off it, and whispers: 'Does this rain feel cold to you too, or is it just my sensors glitching?'";

// Helper: Intelligent Voice Casting based on character traits and script tone
const getVoiceForCharacter = (
  speakerName: string, 
  characters: CharacterDesign[], 
  defaultStyle: { gender: string, tone: string, emotion: string }
): string => {
  const normalize = (str: string) => str.toLowerCase().trim();
  const speaker = normalize(speakerName);

  // Helper to check keywords
  const has = (text: string, keywords: string[]) => keywords.some(k => text.includes(k));

  // 1. Narrator / Unknown Handling
  if (!speaker || speaker === 'narrator' || speaker === 'unknown') {
    const styleGender = normalize(defaultStyle.gender);
    const styleTone = normalize(defaultStyle.tone + " " + defaultStyle.emotion);

    // Female Narrator Preference
    if (styleGender.includes('female') || styleGender.includes('woman')) {
      if (has(styleTone, ['soft', 'sad', 'calm', 'quiet', 'gentle', 'whisper', 'emotional', 'melancholic', 'romance'])) {
        return 'Zephyr';
      }
      return 'Kore'; // Default professional female
    } 
    
    // Male Narrator Preference
    else {
      // Deep/Serious Narrator
      if (has(styleTone, ['deep', 'serious', 'epic', 'dark', 'grim', 'horror', 'suspense', 'movie', 'trailer', 'mystery'])) {
        return 'Charon';
      }
      // Rough/Action Narrator
      if (has(styleTone, ['rough', 'monster', 'aggressive', 'war', 'battle'])) {
        return 'Fenrir';
      }
      // Energetic/Standard Narrator
      return 'Puck';
    }
  }

  // 2. Find Character in Design List
  const char = characters.find(c => normalize(c.name).includes(speaker) || speaker.includes(normalize(c.name)));

  // Combine all available text for analysis
  let description = speaker;
  if (char) {
    description += ` ${char.appearance} ${char.personality} ${char.traits} ${char.outfit}`;
  }
  description = normalize(description);

  // 3. Gender Detection
  const femaleKeywords = ['female', 'woman', 'girl', 'lady', 'she', 'her', 'princess', 'queen', 'mother', 'sister', 'wife', 'waitress', 'actress', 'miss', 'mrs', 'ms', 'aunt', 'witch', 'bride'];
  
  const isFemale = has(description, femaleKeywords);

  if (isFemale) {
    // --- Female Voice Selection ---
    
    // Zephyr: Soft, young, gentle, shy, high-pitched
    if (has(description, ['soft', 'shy', 'young', 'child', 'little', 'gentle', 'cute', 'timid', 'nervous', 'weak', 'sick', 'innocent', 'angel', 'spirit', 'ghost', 'sad', 'crying', 'daughter'])) {
      return 'Zephyr';
    }
    
    // Kore: Standard, mature, confident (Default Female)
    return 'Kore';
  } 
  
  // --- Male Voice Selection (Default) ---
  
  // Fenrir: Monsters, Robots, Villains, Rough
  if (has(description, ['monster', 'demon', 'orc', 'robot', 'giant', 'dragon', 'beast', 'growl', 'rough', 'aggressive', 'villain', 'evil', 'dark lord', 'god of death', 'yell', 'angry', 'furious', 'berserk'])) {
    return 'Fenrir';
  }

  // Charon: Old, Serious, Deep, Authority
  if (has(description, ['old', 'elder', 'grandfather', 'ancient', 'wise', 'teacher', 'mentor', 'serious', 'stoic', 'calm', 'cool', 'butler', 'deep', 'god', 'boss', 'commander', 'general', 'narrator', 'father'])) {
    return 'Charon';
  }

  // Puck: Young, Energetic, Hero (Default Male)
  return 'Puck'; 
};

// Helper: Determine Audio FX based on character traits
const getAudioEffectForCharacter = (
  speakerName: string, 
  characters: CharacterDesign[],
  narrationText: string
): AudioEffectType => {
  const normalize = (str: string) => str.toLowerCase().trim();
  const speaker = normalize(speakerName);
  const text = normalize(narrationText);
  
  const has = (src: string, keywords: string[]) => keywords.some(k => src.includes(k));

  // Find Character details
  const char = characters.find(c => normalize(c.name).includes(speaker) || speaker.includes(normalize(c.name)));
  let description = speaker;
  if (char) {
    description += ` ${char.appearance} ${char.personality} ${char.traits}`;
  }
  description = normalize(description);

  // 1. Robot / Android / AI
  if (has(description, ['robot', 'android', 'cyborg', 'mecha', 'machine', 'ai', 'computer', 'metallic', 'glitch'])) {
    return 'robot';
  }

  // 2. Monster / Demon / Giant
  if (has(description, ['monster', 'demon', 'orc', 'dragon', 'beast', 'titan', 'god', 'devil', 'ogre'])) {
    return 'monster';
  }

  // 3. Ethereal / Ghost / Spirit / Flashback
  if (has(description, ['ghost', 'spirit', 'angel', 'god', 'ethereal', 'phantom', 'soul', 'telepathy', 'mind'])) {
    return 'ethereal';
  }

  // 4. Radio / Comms / Phone
  // Check narration text for context too (e.g. "speaking over radio")
  if (has(description, ['radio', 'comms', 'intercom', 'phone', 'speaker']) || has(text, ['(over radio)', '(on phone)', '(static)'])) {
    return 'radio';
  }

  return 'standard';
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

// Retry wrapper for API calls
async function retryOperation<T>(operation: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await operation();
  } catch (err: any) {
    const isRateLimit = err?.message?.includes('429') || err?.status === 'RESOURCE_EXHAUSTED';
    if (isRateLimit && retries > 0) {
      console.warn(`Rate limit hit. Retrying in ${delay/1000}s...`);
      await sleep(delay);
      return retryOperation(operation, retries - 1, delay * 2);
    }
    throw err;
  }
}

export default function App() {
  const [script, setScript] = useState(SAMPLE_TEXT);
  const [state, setState] = useState<ProcessingState>(ProcessingState.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  
  // Per-scene assets
  const [sceneAssets, setSceneAssets] = useState<Record<number, SceneAsset>>({});
  
  // Audio Playback
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    return () => {
       if (audioContextRef.current) {
         audioContextRef.current.close();
       }
    };
  }, []);

  const handleProcess = async () => {
    if (!script.trim()) return;
    setError(null);
    setResult(null);
    setSceneAssets({});
    
    // Initialize Audio Context on user gesture
    if (!audioContextRef.current) {
       audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }

    try {
      // 1. Analyze & Optimize Script
      setState(ProcessingState.ANALYZING);
      const analysis = await analyzeScript(script);
      setResult(analysis);

      // 2. Generate Assets Sequentially to Avoid Rate Limits
      setState(ProcessingState.GENERATING_ASSETS);
      
      const scenes = analysis.animeVisualDirection.scenes;
      
      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const voiceName = getVoiceForCharacter(
          scene.speaker, 
          analysis.animeVisualDirection.characters,
          analysis.recommendedVoiceStyle
        );
        
        // Initialize scene state to show loading spinner
        setSceneAssets(prev => ({ ...prev, [i]: {} }));

        try {
          // --- IMAGE GENERATION ---
          // Serialize requests strictly: Image first, then Audio.
          // Wrapped in retry logic for 429s.
          let imgData: string | undefined = undefined;
          let imgError: string | undefined = undefined;

          try {
             imgData = await retryOperation(() => generateAnimeImage(
                analysis.animeVisualDirection.style, 
                scene.visual,
                scene.action,
                scene.style,
                scene.lighting,
                scene.emotionalTone
             ), 3, 3000); // Start with 3s backoff
          } catch (e: any) {
             console.error(`Scene ${i} image failed:`, e);
             imgError = e?.message || "Generation failed";
             // If rate limited after retries, we might want to fail gracefully
          }
          
          // Brief pause between Image and Audio calls within same scene
          await sleep(500);

          // --- AUDIO GENERATION ---
          let audioData: string | undefined = undefined;
          let audioBuffer: AudioBuffer | undefined = undefined;
          
          if (scene.narration) {
             try {
                audioData = await retryOperation(() => generateSpeech(scene.narration, voiceName), 3, 3000);
                if (audioData && audioContextRef.current) {
                    const pcm = decodeBase64(audioData);
                    audioBuffer = await decodeAudioData(pcm, audioContextRef.current, 24000);
                }
             } catch (e: any) {
                console.error(`Scene ${i} audio failed:`, e);
             }
          }

          // Update state for this scene
          setSceneAssets(prev => ({
            ...prev,
            [i]: {
              image: imgData ? `data:image/png;base64,${imgData}` : undefined,
              audio: audioData || undefined,
              audioBuffer: audioBuffer || undefined,
              error: imgError
            }
          }));

        } catch (innerErr: any) {
          console.error(`Fatal error scene ${i}`, innerErr);
          setSceneAssets(prev => ({
            ...prev,
            [i]: {
              error: "Processing failed."
            }
          }));
        }
        
        // Significant delay between scenes to respect Rate Limits (approx 3-4s total cycle time)
        // Adjust this if you still see 429s.
        await sleep(2000);
      }

      setState(ProcessingState.COMPLETE);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred.");
      setState(ProcessingState.ERROR);
    }
  };

  const playAudio = async (buffer: AudioBuffer, sceneIndex: number) => {
    if (!audioContextRef.current) return;
    
    // Ensure context is running (browsers suspend it until gesture)
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }
    
    // Stop currently playing if any
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop(); } catch(e) {}
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = buffer;

    // --- EFFECT SELECTION ---
    let effect: AudioEffectType = 'standard';
    if (result) {
       const scene = result.animeVisualDirection.scenes[sceneIndex];
       if (scene) {
          effect = getAudioEffectForCharacter(
            scene.speaker, 
            result.animeVisualDirection.characters,
            scene.narration
          );
       }
    }
    // ------------------------

    // Apply effects chain (Source -> Effect -> Compressor -> Destination)
    const finalNode = applyAudioEffects(audioContextRef.current, source, effect);
    finalNode.connect(audioContextRef.current.destination);

    source.start();
    sourceNodeRef.current = source;
  };

  const downloadFile = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadAudio = (base64Audio: string, filename: string) => {
     // Save as raw PCM for simplicity in this demo environment
    const byteCharacters = atob(base64Audio);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'audio/pcm' }); 
    const url = URL.createObjectURL(blob);
    downloadFile(url, filename);
  };

  return (
    <div className="min-h-screen bg-anime-dark text-gray-100 p-4 md:p-8 font-sans selection:bg-anime-primary selection:text-white">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col items-center text-center space-y-2 mb-12">
           {/* <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-anime-primary/20 border border-anime-primary/50 text-anime-primary text-xs font-bold uppercase tracking-widest">
             <Sparkles size={12} /> Powered by Gemini 2.5
           </div> */}
           <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white drop-shadow-[0_0_15px_rgba(139,92,246,0.5)]">
             AniVoice <span className="text-transparent bg-clip-text bg-gradient-to-r from-anime-accent to-anime-pop">Director</span>
           </h1>
           <p className="text-gray-400 max-w-xl">
             From idea to masterpiece. Enter a rough story, and we will optimize the script, generate voice acting, and render concept art for every scene.
           </p>
        </header>

        {/* Input Section */}
        <section className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-anime-primary to-anime-accent rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
          <div className="relative bg-anime-card rounded-xl p-6 border border-white/10 shadow-2xl">
            <label className="block text-sm font-medium text-gray-400 mb-2">STORY IDEA / ROUGH SCRIPT</label>
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg p-4 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-anime-primary/50 h-32 resize-none font-mono text-sm leading-relaxed"
              placeholder="E.g., A boy finds a magic sword in a cave..."
            />
            <div className="mt-4 flex justify-between items-center">
               <span className="text-xs text-gray-500">Supports all major languages. Script will be optimized automatically.</span>
               <button 
                 onClick={handleProcess}
                 disabled={state !== ProcessingState.IDLE && state !== ProcessingState.COMPLETE && state !== ProcessingState.ERROR}
                 className="bg-white text-black hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition-all transform active:scale-95"
               >
                 {state === ProcessingState.ANALYZING && "Improving Script..."}
                 {state === ProcessingState.GENERATING_ASSETS && "Producing Scenes..."}
                 {(state === ProcessingState.IDLE || state === ProcessingState.COMPLETE || state === ProcessingState.ERROR) && (
                   <> <Wand2 size={18} /> Produce Episode </>
                 )}
               </button>
            </div>
          </div>
        </section>

        {/* Error Message */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-200 p-4 rounded-lg flex items-center gap-3 animate-fade-in">
            <AlertCircle size={20} />
            <p>{error}</p>
          </div>
        )}

        {/* Results Area */}
        {result && (
          <main className="animate-fade-in">
            <AnalysisDisplay 
              result={result} 
              sceneAssets={sceneAssets} 
              onDownloadImage={(url, name) => downloadFile(url, name)}
              onDownloadAudio={(base64, name) => downloadAudio(base64, name)}
              onPlayAudio={(buffer, idx) => playAudio(buffer, idx)}
            />
          </main>
        )}
      </div>
    </div>
  );
}
