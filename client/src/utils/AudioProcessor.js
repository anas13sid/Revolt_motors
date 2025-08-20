/**
 * Enhanced AudioProcessor for client-side audio processing
 * Handles format conversion, voice activity detection, and audio optimization
 */
export class AudioProcessor {
  constructor() {
    this.audioContext = null;
    this.analyser = null;
    this.processor = null;
    this.inputBuffer = [];
    this.isProcessing = false;
    
    // Audio configuration for Gemini Live API
    this.config = {
      sampleRate: 16000,
      channels: 1,
      bitDepth: 16,
      bufferSize: 4096,
      vadThreshold: 0.01,
      vadSmoothingFactor: 0.8
    };
    
    // Voice Activity Detection
    this.vadState = {
      isVoiceActive: false,
      energyHistory: [],
      silenceCounter: 0,
      voiceCounter: 0,
      threshold: this.config.vadThreshold
    };
    
    // Performance monitoring
    this.stats = {
      processedChunks: 0,
      droppedChunks: 0,
      avgProcessingTime: 0,
      lastProcessTime: 0
    };
  }
  
  /**
   * Initialize audio processing
   * @param {MediaStream} mediaStream 
   * @returns {Promise<void>}
   */
  async initialize(mediaStream) {
    try {
      // Create audio context with optimal settings
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: this.config.sampleRate,
        latencyHint: 'interactive'
      });
      
      // Create analyser for voice activity detection
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;
      
      // Create media stream source
      const source = this.audioContext.createMediaStreamSource(mediaStream);
      source.connect(this.analyser);
      
      // Setup audio worklet for real-time processing
      await this.setupAudioWorklet(source);
      
      console.log('AudioProcessor initialized successfully');
    } catch (error) {
      console.error('AudioProcessor initialization failed:', error);
      throw error;
    }
  }
  
  /**
   * Setup audio worklet for low-latency processing
   * @param {MediaStreamAudioSourceNode} source 
   */
  async setupAudioWorklet(source) {
    try {
      // For now, use ScriptProcessorNode (deprecated but widely supported)
      // In production, consider using AudioWorklet
      this.processor = this.audioContext.createScriptProcessor(
        this.config.bufferSize,
        this.config.channels,
        this.config.channels
      );
      
      this.processor.onaudioprocess = (event) => {
        this.processAudioBuffer(event.inputBuffer);
      };
      
      source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
      
    } catch (error) {
      console.error('Audio worklet setup failed:', error);
      throw error;
    }
  }
  
  /**
   * Process audio buffer in real-time
   * @param {AudioBuffer} inputBuffer 
   */
  processAudioBuffer(inputBuffer) {
    if (!this.isProcessing) return;
    
    const startTime = performance.now();
    
    try {
      // Get audio data
      const channelData = inputBuffer.getChannelData(0);
      
      // Perform voice activity detection
      const isVoiceActive = this.detectVoiceActivity(channelData);
      
      // Only process if voice is detected or we're in a voice segment
      if (isVoiceActive || this.vadState.isVoiceActive) {
        // Convert to the format expected by Gemini Live API
        const processedData = this.convertToPCM16(channelData);
        
        // Add to buffer for transmission
        this.inputBuffer.push(processedData);
        
        // Trigger callback if buffer is ready
        if (this.onAudioData && this.inputBuffer.length > 0) {
          const audioChunk = this.combineBuffers();
          this.onAudioData(audioChunk);
          this.inputBuffer = [];
        }
      }
      
      // Update statistics
      this.updateStats(performance.now() - startTime);
      
    } catch (error) {
      console.error('Audio processing error:', error);
      this.stats.droppedChunks++;
    }
  }
  
  /**
   * Detect voice activity using energy-based detection
   * @param {Float32Array} audioData 
   * @returns {boolean} isVoiceActive
   */
  detectVoiceActivity(audioData) {
    // Calculate RMS energy
    let sum = 0;
    for (let i = 0; i < audioData.length; i++) {
      sum += audioData[i] * audioData[i];
    }
    const rms = Math.sqrt(sum / audioData.length);
    
    // Add to energy history
    this.vadState.energyHistory.push(rms);
    if (this.vadState.energyHistory.length > 10) {
      this.vadState.energyHistory.shift();
    }
    
    // Calculate adaptive threshold
    const avgEnergy = this.vadState.energyHistory.reduce((a, b) => a + b, 0) / this.vadState.energyHistory.length;
    const adaptiveThreshold = Math.max(this.config.vadThreshold, avgEnergy * 0.5);
    
    // Voice activity decision with hysteresis
    const isCurrentlyActive = rms > adaptiveThreshold;
    
    if (isCurrentlyActive) {
      this.vadState.voiceCounter++;
      this.vadState.silenceCounter = 0;
    } else {
      this.vadState.silenceCounter++;
      this.vadState.voiceCounter = Math.max(0, this.vadState.voiceCounter - 1);
    }
    
    // Update voice state with smoothing
    const wasActive = this.vadState.isVoiceActive;
    this.vadState.isVoiceActive = this.vadState.voiceCounter > 2 || 
                                  (wasActive && this.vadState.silenceCounter < 5);
    
    return this.vadState.isVoiceActive;
  }
  
  /**
   * Convert Float32Array to 16-bit PCM
   * @param {Float32Array} float32Data 
   * @returns {ArrayBuffer} PCM data
   */
  convertToPCM16(float32Data) {
    const buffer = new ArrayBuffer(float32Data.length * 2);
    const view = new DataView(buffer);
    
    for (let i = 0; i < float32Data.length; i++) {
      // Convert float (-1 to 1) to 16-bit signed integer
      const sample = Math.max(-1, Math.min(1, float32Data[i]));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(i * 2, int16, true); // little-endian
    }
    
    return buffer;
  }
  
  /**
   * Combine multiple audio buffers
   * @returns {ArrayBuffer} combined buffer
   */
  combineBuffers() {
    if (this.inputBuffer.length === 0) return new ArrayBuffer(0);
    
    const totalLength = this.inputBuffer.reduce((sum, buffer) => sum + buffer.byteLength, 0);
    const combined = new ArrayBuffer(totalLength);
    const view = new Uint8Array(combined);
    
    let offset = 0;
    for (const buffer of this.inputBuffer) {
      view.set(new Uint8Array(buffer), offset);
      offset += buffer.byteLength;
    }
    
    return combined;
  }
  
  /**
   * Start audio processing
   * @param {Function} onAudioData callback for processed audio
   */
  start(onAudioData) {
    this.onAudioData = onAudioData;
    this.isProcessing = true;
    this.vadState.isVoiceActive = false;
    this.vadState.silenceCounter = 0;
    this.vadState.voiceCounter = 0;
    
    console.log('AudioProcessor started');
  }
  
  /**
   * Stop audio processing
   */
  stop() {
    this.isProcessing = false;
    this.onAudioData = null;
    this.inputBuffer = [];
    
    console.log('AudioProcessor stopped');
  }
  
  /**
   * Get current audio level for visualization
   * @returns {number} normalized audio level (0-1)
   */
  getCurrentAudioLevel() {
    if (!this.analyser) return 0;
    
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(dataArray);
    
    // Calculate average
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    
    return (sum / dataArray.length) / 255;
  }
  
  /**
   * Update processing statistics
   * @param {number} processingTime 
   */
  updateStats(processingTime) {
    this.stats.processedChunks++;
    this.stats.lastProcessTime = processingTime;
    
    // Calculate rolling average
    const alpha = 0.1;
    this.stats.avgProcessingTime = 
      this.stats.avgProcessingTime * (1 - alpha) + processingTime * alpha;
  }
  
  /**
   * Get processing statistics
   * @returns {Object} stats
   */
  getStats() {
    return {
      ...this.stats,
      vadState: { ...this.vadState },
      config: { ...this.config }
    };
  }
  
  /**
   * Cleanup resources
   */
  cleanup() {
    this.stop();
    
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    console.log('AudioProcessor cleaned up');
  }
}
