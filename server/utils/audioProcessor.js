/**
 * AudioProcessor handles audio format conversion and processing
 * for Gemini Live API compatibility
 */
class AudioProcessor {
  constructor() {
    // Gemini Live API audio requirements
    this.inputSampleRate = parseInt(process.env.AUDIO_SAMPLE_RATE_INPUT) || 16000;
    this.outputSampleRate = parseInt(process.env.AUDIO_SAMPLE_RATE_OUTPUT) || 24000;
    this.channels = parseInt(process.env.AUDIO_CHANNELS) || 1;
    this.bitDepth = parseInt(process.env.AUDIO_BIT_DEPTH) || 16;
  }
  
  /**
   * Process incoming audio data for Gemini Live API
   * @param {string|Buffer} audioData - Base64 string or Buffer
   * @returns {Object} processed audio data
   */
  processInputAudio(audioData) {
    try {
      let buffer;
      
      // Convert to buffer if base64 string
      if (typeof audioData === 'string') {
        buffer = Buffer.from(audioData, 'base64');
      } else if (Buffer.isBuffer(audioData)) {
        buffer = audioData;
      } else {
        throw new Error('Invalid audio data format');
      }
      
      // Validate audio data
      if (buffer.length === 0) {
        throw new Error('Empty audio buffer');
      }
      
      // For now, assume the audio is already in the correct format
      // In a production environment, you might want to add resampling
      const processedData = {
        data: buffer.toString('base64'),
        mimeType: `audio/pcm;rate=${this.inputSampleRate}`,
        sampleRate: this.inputSampleRate,
        channels: this.channels,
        bitDepth: this.bitDepth,
        timestamp: Date.now()
      };
      
      return processedData;
    } catch (error) {
      console.error('Error processing input audio:', error);
      throw error;
    }
  }
  
  /**
   * Process outgoing audio data from Gemini Live API
   * @param {Object} geminiAudioData - Audio data from Gemini
   * @returns {Object} processed audio data for client
   */
  processOutputAudio(geminiAudioData) {
    try {
      if (!geminiAudioData || !geminiAudioData.data) {
        throw new Error('Invalid Gemini audio data');
      }
      
      // Process the audio data from Gemini
      const processedData = {
        data: geminiAudioData.data,
        mimeType: geminiAudioData.mimeType || `audio/pcm;rate=${this.outputSampleRate}`,
        sampleRate: this.outputSampleRate,
        channels: this.channels,
        bitDepth: this.bitDepth,
        timestamp: Date.now()
      };
      
      return processedData;
    } catch (error) {
      console.error('Error processing output audio:', error);
      throw error;
    }
  }
  
  /**
   * Validate audio format
   * @param {Object} audioData 
   * @returns {boolean} isValid
   */
  validateAudioFormat(audioData) {
    if (!audioData || !audioData.data) {
      return false;
    }
    
    // Check if data is valid base64
    try {
      Buffer.from(audioData.data, 'base64');
    } catch (error) {
      return false;
    }
    
    return true;
  }
  
  /**
   * Convert audio buffer to PCM format
   * @param {Buffer} buffer 
   * @param {number} sourceSampleRate 
   * @param {number} targetSampleRate 
   * @returns {Buffer} converted buffer
   */
  convertToPCM(buffer, sourceSampleRate = 44100, targetSampleRate = 16000) {
    // Simple downsampling by taking every nth sample
    // In production, you'd want to use a proper audio library like node-ffmpeg
    if (sourceSampleRate === targetSampleRate) {
      return buffer;
    }
    
    const ratio = sourceSampleRate / targetSampleRate;
    const outputLength = Math.floor(buffer.length / ratio);
    const output = Buffer.alloc(outputLength);
    
    for (let i = 0; i < outputLength; i += 2) {
      const sourceIndex = Math.floor(i * ratio);
      if (sourceIndex < buffer.length - 1) {
        output[i] = buffer[sourceIndex];
        output[i + 1] = buffer[sourceIndex + 1];
      }
    }
    
    return output;
  }
  
  /**
   * Calculate audio duration in milliseconds
   * @param {number} bufferLength 
   * @param {number} sampleRate 
   * @param {number} channels 
   * @param {number} bitDepth 
   * @returns {number} duration in ms
   */
  calculateDuration(bufferLength, sampleRate = this.inputSampleRate, channels = this.channels, bitDepth = this.bitDepth) {
    const bytesPerSample = bitDepth / 8;
    const totalSamples = bufferLength / (channels * bytesPerSample);
    return (totalSamples / sampleRate) * 1000;
  }
  
  /**
   * Create silence buffer
   * @param {number} durationMs 
   * @param {number} sampleRate 
   * @returns {Buffer} silence buffer
   */
  createSilence(durationMs, sampleRate = this.inputSampleRate) {
    const samplesNeeded = Math.floor((durationMs / 1000) * sampleRate);
    const bytesNeeded = samplesNeeded * this.channels * (this.bitDepth / 8);
    return Buffer.alloc(bytesNeeded, 0);
  }
  
  /**
   * Detect if audio contains speech (simple volume-based detection)
   * @param {Buffer} buffer 
   * @returns {boolean} hasSpeech
   */
  detectSpeech(buffer) {
    if (buffer.length < 2) return false;
    
    let sum = 0;
    let samples = 0;
    
    // Calculate RMS (Root Mean Square) for volume detection
    for (let i = 0; i < buffer.length - 1; i += 2) {
      const sample = buffer.readInt16LE(i);
      sum += sample * sample;
      samples++;
    }
    
    const rms = Math.sqrt(sum / samples);
    const threshold = 1000; // Adjust based on testing
    
    return rms > threshold;
  }
  
  /**
   * Get audio processing statistics
   * @returns {Object} stats
   */
  getStats() {
    return {
      inputSampleRate: this.inputSampleRate,
      outputSampleRate: this.outputSampleRate,
      channels: this.channels,
      bitDepth: this.bitDepth,
      supportedFormats: ['audio/pcm', 'audio/wav'],
      maxBufferSize: 1024 * 1024 // 1MB
    };
  }
}

module.exports = { AudioProcessor };
