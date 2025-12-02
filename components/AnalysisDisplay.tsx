

import React from 'react';
import { AnalysisResult, SceneAsset } from '../types';
import { Sparkles, Film, Mic, Download, Play, Pause, AlertCircle } from './Icons';

interface Props {
  result: AnalysisResult;
  sceneAssets: Record<number, SceneAsset>;
  onDownloadImage: (url: string, filename: string) => void;
  onDownloadAudio: (base64: string, filename: string) => void;
  onPlayAudio: (buffer: AudioBuffer, sceneIndex: number) => void;
}

const SectionTitle: React.FC<{ icon: React.ReactNode; title: string }> = ({ icon, title }) => (
  <h3 className="text-xl font-bold text-anime-accent flex items-center gap-2 mb-4 mt-8 border-b border-anime-accent/30 pb-2">
    {icon} {title}
  </h3>
);

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <div className={`bg-anime-card/50 backdrop-blur-sm border border-white/10 p-6 rounded-xl ${className}`}>
    {children}
  </div>
);

export const AnalysisDisplay: React.FC<Props> = ({ 
  result, 
  sceneAssets, 
  onDownloadImage,
  onDownloadAudio,
  onPlayAudio
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Script & Settings */}
      <div className="grid lg:grid-cols-2 gap-6">
           <Card>
             <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
               <Mic size={16} className="text-anime-primary"/> Full Optimized Script
             </h4>
             <p className="font-mono text-sm bg-black/30 p-4 rounded-lg text-gray-300 leading-relaxed whitespace-pre-wrap max-h-[300px] overflow-y-auto">
               {result.finalScript}
             </p>
           </Card>
           
           <div className="space-y-6">
             <Card>
              <h4 className="font-semibold text-white mb-3">Director's Notes</h4>
              <div className="space-y-2 text-sm">
                 <p className="text-gray-300"><span className="text-anime-accent font-bold">Language:</span> {result.detectedLanguage}</p>
                 <p className="text-gray-300"><span className="text-anime-accent font-bold">Voice:</span> {result.recommendedVoiceStyle.gender}, {result.recommendedVoiceStyle.emotion}</p>
                 <div className="p-2 bg-white/5 rounded italic text-gray-400 text-xs mt-2 border-l-2 border-anime-accent">
                   "{result.recommendedVoiceStyle.reason}"
                 </div>
              </div>
             </Card>

             <Card>
              <h4 className="font-semibold text-white mb-3">Visual Style</h4>
               <p className="text-xl font-bold text-white text-shadow-lg mb-2">{result.animeVisualDirection.style}</p>
               <div className="flex flex-wrap gap-2">
                 {result.animeVisualDirection.characters.map((c, i) => (
                   <span key={i} className="text-xs px-2 py-1 bg-anime-primary/20 text-anime-primary rounded border border-anime-primary/30">
                     {c.name}
                   </span>
                 ))}
               </div>
             </Card>
           </div>
      </div>

      {/* Scenes & Visuals */}
      <div>
        <SectionTitle icon={<Film className="w-5 h-5" />} title="Scene Breakdown & Storyboard" />
        
        <div className="space-y-8">
           {result.animeVisualDirection.scenes.map((scene, idx) => {
             const asset = sceneAssets[idx];
             const hasImage = asset?.image;
             const hasAudio = asset?.audio;
             const error = asset?.error;

             return (
               <div key={idx} className="bg-anime-card border border-white/10 rounded-xl overflow-hidden flex flex-col md:flex-row shadow-xl">
                  {/* Image Section */}
                  <div className="md:w-1/3 bg-black relative min-h-[250px] md:min-h-auto">
                     {hasImage ? (
                       <div className="relative w-full h-full group">
                         <img src={asset.image} alt={`Scene ${idx + 1}`} className="w-full h-full object-cover" />
                         <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button 
                              onClick={() => onDownloadImage(asset.image!, `scene_${idx + 1}.png`)}
                              className="bg-white text-black px-4 py-2 rounded-full font-bold flex items-center gap-2 transform hover:scale-105 transition-transform"
                            >
                              <Download size={16} /> Save Image
                            </button>
                         </div>
                       </div>
                     ) : error ? (
                        <div className="w-full h-full flex flex-col items-center justify-center text-red-400 gap-2 p-8 text-center bg-red-900/10">
                          <AlertCircle size={32} />
                          <span className="text-xs font-mono">{error}</span>
                       </div>
                     ) : (
                       <div className="w-full h-full flex flex-col items-center justify-center text-gray-600 gap-2 p-8">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-anime-accent"></div>
                          <span className="text-xs">Generating art...</span>
                       </div>
                     )}
                     <div className="absolute top-2 left-2 bg-black/70 backdrop-blur text-white text-xs font-bold px-2 py-1 rounded">
                       Scene {idx + 1}
                     </div>
                  </div>

                  {/* Details Section */}
                  <div className="md:w-2/3 p-6 flex flex-col justify-between">
                     <div className="space-y-4">
                        <div className="flex items-center gap-2 text-xs text-anime-accent font-mono uppercase tracking-widest">
                           <span>{scene.timestamp}</span>
                           <span>•</span>
                           <span>{scene.camera}</span>
                        </div>
                        
                        <div>
                          <p className="text-white text-lg font-medium leading-snug mb-2">{scene.visual}</p>
                          {/* Narration Box */}
                          <div className="bg-anime-dark/50 border-l-4 border-anime-primary p-3 rounded-r-lg">
                            <p className="text-gray-400 text-xs uppercase mb-1">{scene.speaker || 'Narrator'}</p>
                            <p className="text-gray-200 italic">"{scene.narration}"</p>
                            
                            {/* Audio Controls */}
                            <div className="flex items-center gap-3 mt-3">
                                <button 
                                  onClick={() => asset.audioBuffer && onPlayAudio(asset.audioBuffer, idx)}
                                  disabled={!asset?.audioBuffer}
                                  className="w-8 h-8 rounded-full bg-anime-pop text-white flex items-center justify-center disabled:opacity-50 hover:bg-rose-500 transition-colors"
                                >
                                  <Play size={14} fill="currentColor" className="ml-0.5"/>
                                </button>
                                {hasAudio && (
                                  <button 
                                    onClick={() => onDownloadAudio(asset.audio!, `scene_${idx+1}_voice.pcm`)}
                                    className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
                                  >
                                    <Download size={12} /> PCM
                                  </button>
                                )}
                                {!hasAudio && !error && <span className="text-xs text-gray-600 animate-pulse">Generating voice...</span>}
                                {error && <span className="text-xs text-red-500">Generation failed</span>}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm text-gray-400 bg-black/20 p-4 rounded-lg mt-2">
                           <div>
                              <span className="block text-gray-500 text-xs uppercase mb-1">Action</span>
                              {scene.action}
                           </div>
                           <div>
                              <span className="block text-gray-500 text-xs uppercase mb-1">Atmosphere</span>
                              {scene.emotionalTone}
                           </div>
                        </div>
                     </div>
                     
                     <div className="mt-4 pt-4 border-t border-white/5 text-xs text-gray-500 flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-1">
                          <Sparkles size={12} className="text-yellow-400"/>
                          <span>Lighting: {scene.lighting}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Film size={12} className="text-blue-400"/>
                          <span>Transition: <span className="text-gray-300">{scene.transition}</span></span>
                        </div>
                     </div>
                  </div>
               </div>
             );
           })}
        </div>
      </div>

    </div>
  );
};