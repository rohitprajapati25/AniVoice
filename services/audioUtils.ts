
/**
 * Decodes a base64 string into a Uint8Array.
 */
export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes raw PCM data into an AudioBuffer.
 */
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      // Convert Int16 to Float32 [-1.0, 1.0]
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Utility to create a distortion curve for the WaveShaperNode
function makeDistortionCurve(amount: number) {
  const k = typeof amount === 'number' ? amount : 50;
  const n_samples = 44100;
  const curve = new Float32Array(n_samples);
  const deg = Math.PI / 180;
  
  for (let i = 0; i < n_samples; ++i) {
    const x = i * 2 / n_samples - 1;
    curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export type AudioEffectType = 'standard' | 'robot' | 'monster' | 'radio' | 'ethereal';

/**
 * Applies character-specific audio processing (effects + compression).
 */
export function applyAudioEffects(
  ctx: AudioContext,
  source: AudioNode,
  effectType: AudioEffectType = 'standard'
): AudioNode {
  const input = ctx.createGain();
  const output = ctx.createGain();
  
  // Connect source to our input container
  source.connect(input);

  // 1. EFFECT STAGE
  let effectOutput: AudioNode = input;

  if (effectType === 'robot') {
    // ROBOT: Comb Filter (Short Delay with high feedback)
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.015; // 15ms delay creates metallic ring
    
    const feedback = ctx.createGain();
    feedback.gain.value = 0.7;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2000;

    // Dry path
    input.connect(output);

    // Wet path (Feedback loop)
    input.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(filter);
    filter.connect(output);

    // We modify gain to balance loudness
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.8;
    // Intercept to balance
    effectOutput = output; 

  } else if (effectType === 'monster') {
    // MONSTER: Low Boost + Mild Distortion
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 200;
    lowShelf.gain.value = 10; // Boost bass

    const distortion = ctx.createWaveShaper();
    distortion.curve = makeDistortionCurve(20); // Mild grit
    distortion.oversample = '4x';

    input.connect(lowShelf);
    lowShelf.connect(distortion);
    effectOutput = distortion;

  } else if (effectType === 'radio') {
    // RADIO: Bandpass (Telephone effect) + Noise/Grit
    const highPass = ctx.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 500;

    const lowPass = ctx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 3000;

    const distortion = ctx.createWaveShaper();
    distortion.curve = makeDistortionCurve(50); // More distortion

    input.connect(highPass);
    highPass.connect(lowPass);
    lowPass.connect(distortion);
    effectOutput = distortion;

  } else if (effectType === 'ethereal') {
    // ETHEREAL: Delay + High Pass (Ghostly echo)
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.3;
    
    const feedback = ctx.createGain();
    feedback.gain.value = 0.4;
    
    const highPass = ctx.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 1000; // Remove body from echo

    // Dry
    input.connect(output);
    
    // Wet
    input.connect(delay);
    delay.connect(highPass);
    highPass.connect(feedback);
    feedback.connect(delay);
    highPass.connect(output);
    
    effectOutput = output;

  } else {
    // STANDARD: Direct connection
    input.connect(output);
    effectOutput = output;
  }

  // 2. COMPRESSION STAGE (Always apply to normalize volume)
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -24;
  compressor.knee.value = 30;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.25;

  effectOutput.connect(compressor);
  
  // Return the last node for the caller to connect to destination
  return compressor;
}
