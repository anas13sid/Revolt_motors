import { AudioProcessor } from '../utils/AudioProcessor.js';
import { PerformanceMonitor } from '../utils/PerformanceMonitor.js';
import { FEATURES } from '../config/environment.js';

/**
 * VoiceChatService handles WebRTC audio streaming and WebSocket communication
 * with the backend server for real-time voice chat functionality
 */
export class VoiceChatService {
  constructor(callbacks = {}) {
    this.callbacks = {
      onConnectionChange: callbacks.onConnectionChange || (() => {}),
      onRecordingChange: callbacks.onRecordingChange || (() => {}),
      onSpeakingChange: callbacks.onSpeakingChange || (() => {}),
      onTranscript: callbacks.onTranscript || (() => {}),
      onError: callbacks.onError || (() => {}),
      onAudioLevel: callbacks.onAudioLevel || (() => {}),
      onLatency: callbacks.onLatency || (() => {})
    };
    
    this.ws = null;
    this.mediaStream = null;
    this.audioProcessor = null;
    this.performanceMonitor = null;
    this.isConnected = false;
    this.isRecording = false;
    this.sessionId = null;
    
    // Audio configuration
    this.audioConfig = {
      sampleRate: 16000,
      channels: 1,
      bitDepth: 16,
      bufferSize: 4096
    };
    
    // Performance tracking
    this.lastMessageTime = null;
    this.latencyHistory = [];

    // Voice Activity Detection
    this.vadSilenceThreshold = 0.01; // Silence threshold
    this.vadSilenceDuration = 1500; // 1.5 seconds of silence to trigger end
    this.vadLastVoiceTime = null;
    this.vadSilenceTimer = null;
    
    // Audio level monitoring
    this.audioLevelInterval = null;

    // Initialize performance monitoring
    if (FEATURES.PERFORMANCE_MONITORING) {
      this.performanceMonitor = new PerformanceMonitor();
      this.performanceMonitor.addCallback((data) => {
        if (data.type === 'optimization') {
          this.handlePerformanceOptimization(data);
        }
      });
    }
  }
  
  /**
   * Connect to the voice chat service
   * @returns {Promise<string>} sessionId
   */
  async connect() {
    try {
      // Create session
      const response = await fetch('/api/session/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        throw new Error('Failed to create session');
      }
      
      const { sessionId, wsUrl } = await response.json();
      this.sessionId = sessionId;
      
      // Setup WebSocket connection
      await this.connectWebSocket(wsUrl);
      
      // Setup audio
      await this.setupAudio();
      
      this.isConnected = true;
      this.callbacks.onConnectionChange(true);
      
      return sessionId;
    } catch (error) {
      console.error('Connection error:', error);
      this.callbacks.onError(error);
      throw error;
    }
  }
  
  /**
   * Setup WebSocket connection
   * @param {string} _wsUrl - WebSocket URL (unused, using proxy)
   */
  async connectWebSocket(_wsUrl) {
    return new Promise((resolve, reject) => {
      try {
        // Use the provided WebSocket URL, but adjust for development proxy
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsHost = window.location.host;
        this.ws = new WebSocket(`${wsProtocol}//${wsHost}/ws`);
        
        this.ws.onopen = () => {
          console.log('WebSocket connected');
          
          // Initialize session
          this.ws.send(JSON.stringify({
            type: 'session_init',
            sessionId: this.sessionId
          }));
          
          resolve();
        };
        
        this.ws.onmessage = (event) => {
          this.handleWebSocketMessage(event);

          // Record network activity
          if (this.performanceMonitor) {
            this.performanceMonitor.recordNetworkActivity('received', event.data.length);
          }
        };
        
        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.isConnected = false;
          this.callbacks.onConnectionChange(false);
        };
        
        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };
        
      } catch (error) {
        reject(error);
      }
    });
  }
  
  /**
   * Handle incoming WebSocket messages
   * @param {MessageEvent} event 
   */
  handleWebSocketMessage(event) {
    try {
      const message = JSON.parse(event.data);
      
      switch (message.type) {
        case 'connection_established':
          console.log('Connection established');
          break;
          
        case 'session_ready':
          console.log('Session ready');
          break;
          
        case 'gemini_message':
          this.handleGeminiMessage(message.data);
          break;
          
        case 'error':
          console.error('Server error:', message.error);
          this.callbacks.onError(new Error(message.error));
          break;
          
        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error parsing WebSocket message:', error);
    }
  }
  
  /**
   * Handle messages from Gemini Live API
   * @param {Object} data 
   */
  handleGeminiMessage(data) {
    const now = Date.now();
    
    switch (data.type) {
      case 'audio_response':
        this.playAudioResponse(data.data, data.mimeType);
        this.callbacks.onSpeakingChange(true);
        break;
        
      case 'text_response':
        this.callbacks.onTranscript({
          type: 'assistant',
          text: data.text,
          timestamp: now
        });
        break;
        
      case 'turn_complete':
        this.callbacks.onSpeakingChange(false);

        // Calculate latency
        if (this.lastMessageTime) {
          const latency = now - this.lastMessageTime;
          this.updateLatency(latency);

          // Record performance metrics
          if (this.performanceMonitor) {
            this.performanceMonitor.recordLatency(latency);
          }
        }
        break;
        
      case 'setup_complete':
        console.log('Gemini setup complete');
        break;
    }
  }
  
  /**
   * Setup audio input/output
   */
  async setupAudio() {
    try {
      // Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.audioConfig.sampleRate,
          channelCount: this.audioConfig.channels,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      // Initialize enhanced audio processor
      this.audioProcessor = new AudioProcessor();
      await this.audioProcessor.initialize(this.mediaStream);

      // Setup audio analysis for visualization
      this.setupAudioAnalysis();

      console.log('Audio setup complete');
    } catch (error) {
      console.error('Audio setup error:', error);
      throw new Error('Microphone access denied or not available');
    }
  }
  
  /**
   * Setup audio level analysis for visualization
   */
  setupAudioAnalysis() {
    // Start monitoring audio levels using the enhanced processor
    this.startAudioLevelMonitoring();
  }
  
  /**
   * Start monitoring audio levels
   */
  startAudioLevelMonitoring() {
    this.audioLevelInterval = setInterval(() => {
      if (this.audioProcessor) {
        const level = this.audioProcessor.getCurrentAudioLevel();
        this.callbacks.onAudioLevel(level);

        // Voice Activity Detection
        this.handleVoiceActivity(level);
      }
    }, 100);
  }

  /**
   * Handle voice activity detection
   * @param {number} audioLevel
   */
  handleVoiceActivity(audioLevel) {
    const now = Date.now();

    if (audioLevel > this.vadSilenceThreshold) {
      // Voice detected
      this.vadLastVoiceTime = now;

      // Clear any existing silence timer
      if (this.vadSilenceTimer) {
        clearTimeout(this.vadSilenceTimer);
        this.vadSilenceTimer = null;
      }
    } else if (this.vadLastVoiceTime && this.isRecording) {
      // Silence detected
      const silenceDuration = now - this.vadLastVoiceTime;

      if (silenceDuration > this.vadSilenceDuration && !this.vadSilenceTimer) {
        // Start silence timer
        this.vadSilenceTimer = setTimeout(() => {
          console.log('🔇 Voice activity ended - triggering response');
          this.triggerVoiceActivityEnd();
        }, 500); // Small delay to avoid false triggers
      }
    }
  }

  /**
   * Trigger voice activity end
   */
  triggerVoiceActivityEnd() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'voice_activity_end'
      }));
    }

    // Reset VAD state
    this.vadLastVoiceTime = null;
    if (this.vadSilenceTimer) {
      clearTimeout(this.vadSilenceTimer);
      this.vadSilenceTimer = null;
    }
  }
  
  /**
   * Start recording audio
   */
  async startRecording() {
    if (!this.mediaStream || this.isRecording || !this.audioProcessor) return;

    try {
      // Start enhanced audio processing
      this.audioProcessor.start((audioData) => {
        this.sendAudioData(audioData);
      });

      this.isRecording = true;
      this.lastMessageTime = Date.now();

      this.callbacks.onRecordingChange(true);
      console.log('Recording started with enhanced processing');
    } catch (error) {
      console.error('Recording start error:', error);
      this.callbacks.onError(error);
    }
  }
  
  /**
   * Stop recording audio
   */
  async stopRecording() {
    if (!this.isRecording || !this.audioProcessor) return;

    try {
      this.audioProcessor.stop();
      this.isRecording = false;

      // Send voice activity end signal to trigger Gemini response
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'voice_activity_end'
        }));
      }

      this.callbacks.onRecordingChange(false);
      console.log('Recording stopped');
    } catch (error) {
      console.error('Recording stop error:', error);
      this.callbacks.onError(error);
    }
  }
  
  /**
   * Send processed audio data to server
   * @param {ArrayBuffer} audioData
   */
  async sendAudioData(audioData) {
    try {
      const base64Data = this.convertToBase64(audioData);

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'audio_data',
          data: base64Data
        }));
      }
    } catch (error) {
      console.error('Audio sending error:', error);
    }
  }
  
  /**
   * Convert ArrayBuffer to base64
   * @param {ArrayBuffer} buffer 
   * @returns {string} base64 string
   */
  convertToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
  
  /**
   * Play audio response from Gemini
   * @param {string} audioData base64 encoded audio
   * @param {string} mimeType 
   */
  async playAudioResponse(audioData, mimeType) {
    try {
      console.log('🎵 Playing audio response:', {
        dataLength: audioData?.length,
        mimeType: mimeType,
        dataPreview: audioData?.substring(0, 50)
      });

      if (!audioData) {
        console.error('❌ No audio data received');
        return;
      }

      const audioBuffer = this.base64ToArrayBuffer(audioData);
      console.log('🔊 Audio buffer created:', audioBuffer.byteLength, 'bytes');

      const blob = new Blob([audioBuffer], { type: mimeType || 'audio/wav' });
      console.log('🎧 Audio blob created:', blob.size, 'bytes, type:', blob.type);

      const audioUrl = URL.createObjectURL(blob);
      console.log('🔗 Audio URL created:', audioUrl);

      const audio = new Audio(audioUrl);

      // Add more event listeners for debugging
      audio.onloadstart = () => console.log('🎵 Audio loading started');
      audio.oncanplay = () => console.log('🎵 Audio can play');
      audio.onplay = () => console.log('🎵 Audio started playing');
      audio.onpause = () => console.log('🎵 Audio paused');
      audio.onerror = (e) => console.error('❌ Audio error:', e, audio.error);

      audio.onended = () => {
        console.log('🎵 Audio playback ended');
        URL.revokeObjectURL(audioUrl);
        this.callbacks.onSpeakingChange(false);
      };

      // Set volume and try to play
      audio.volume = 1.0;
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            console.log('✅ Audio playback started successfully');
          })
          .catch(error => {
            console.error('❌ Audio play failed:', error);
            // Try alternative playback method
            this.tryAlternativePlayback(audioBuffer, mimeType);
          });
      }

    } catch (error) {
      console.error('❌ Audio playback error:', error);
      this.callbacks.onSpeakingChange(false);
    }
  }
  
  /**
   * Try alternative audio playback using Web Audio API
   * @param {ArrayBuffer} audioBuffer
   * @param {string} mimeType
   */
  async tryAlternativePlayback(audioBuffer, mimeType) {
    try {
      console.log('🔄 Trying Web Audio API playback...');

      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window['webkitAudioContext'])();
      }

      // For PCM audio, we need to handle it differently
      if (mimeType === 'audio/pcm' || !mimeType) {
        await this.playPCMAudio(audioBuffer);
      } else {
        // For other formats, try to decode
        const decodedAudio = await this.audioContext.decodeAudioData(audioBuffer.slice());
        const source = this.audioContext.createBufferSource();
        source.buffer = decodedAudio;
        source.connect(this.audioContext.destination);
        source.start();

        source.onended = () => {
          console.log('✅ Web Audio API playback ended');
          this.callbacks.onSpeakingChange(false);
        };
      }
    } catch (error) {
      console.error('❌ Web Audio API playback failed:', error);
      this.callbacks.onSpeakingChange(false);
    }
  }

  /**
   * Play PCM audio data
   * @param {ArrayBuffer} audioBuffer
   */
  async playPCMAudio(audioBuffer) {
    try {
      console.log('🎵 Playing PCM audio...');

      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window['webkitAudioContext'])();
      }

      // Assume 16-bit PCM, 24kHz sample rate (Gemini's output format)
      const sampleRate = 24000;
      const channels = 1;
      const bytesPerSample = 2;

      const samples = audioBuffer.byteLength / bytesPerSample;
      const audioBufferNode = this.audioContext.createBuffer(channels, samples, sampleRate);

      // Convert PCM data to float32
      const channelData = audioBufferNode.getChannelData(0);
      const view = new DataView(audioBuffer);

      for (let i = 0; i < samples; i++) {
        const sample = view.getInt16(i * bytesPerSample, true); // little-endian
        channelData[i] = sample / 32768.0; // Convert to float32 [-1, 1]
      }

      const source = this.audioContext.createBufferSource();
      source.buffer = audioBufferNode;
      source.connect(this.audioContext.destination);
      source.start();

      source.onended = () => {
        console.log('✅ PCM audio playback ended');
        this.callbacks.onSpeakingChange(false);
      };

    } catch (error) {
      console.error('❌ PCM audio playback failed:', error);
      this.callbacks.onSpeakingChange(false);
    }
  }

  /**
   * Convert base64 to ArrayBuffer
   * @param {string} base64
   * @returns {ArrayBuffer}
   */
  base64ToArrayBuffer(base64) {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }
  
  /**
   * Send text message
   * @param {string} text 
   */
  async sendText(text) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    
    this.lastMessageTime = Date.now();
    
    this.ws.send(JSON.stringify({
      type: 'text_message',
      text
    }));
  }
  
  /**
   * Send interrupt signal
   */
  async interrupt() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Record user interaction
    if (this.performanceMonitor) {
      this.performanceMonitor.recordUserInteraction('interruption');
    }

    this.ws.send(JSON.stringify({
      type: 'interrupt'
    }));

    // Record network activity
    if (this.performanceMonitor) {
      this.performanceMonitor.recordNetworkActivity('sent', 50); // Approximate message size
    }
  }
  
  /**
   * Update latency tracking
   * @param {number} latency
   */
  updateLatency(latency) {
    this.latencyHistory.push(latency);
    if (this.latencyHistory.length > 10) {
      this.latencyHistory.shift();
    }

    const avgLatency = this.latencyHistory.reduce((sum, l) => sum + l, 0) / this.latencyHistory.length;
    this.callbacks.onLatency(Math.round(avgLatency));
  }

  /**
   * Handle performance optimization suggestions
   * @param {Object} optimization
   */
  handlePerformanceOptimization(optimization) {
    if (FEATURES.DEBUG_LOGGING) {
      console.log('🔧 Applying performance optimization:', optimization);
    }

    switch (optimization.action) {
      case 'reduce_buffer_size':
        if (this.audioProcessor) {
          // Reduce buffer size for lower latency
          this.audioProcessor.config.bufferSize = Math.max(1024, this.audioProcessor.config.bufferSize / 2);
        }
        break;

      case 'reduce_quality':
        // Temporarily reduce audio quality
        if (this.audioProcessor) {
          this.audioProcessor.config.vadThreshold *= 1.5; // Less sensitive VAD
        }
        break;

      case 'increase_buffer_size':
        if (this.audioProcessor) {
          // Increase buffer size for stability
          this.audioProcessor.config.bufferSize = Math.min(8192, this.audioProcessor.config.bufferSize * 2);
        }
        break;
    }
  }
  
  /**
   * Disconnect from service
   */
  async disconnect() {
    try {
      // Stop recording
      if (this.isRecording) {
        await this.stopRecording();
      }
      
      // Stop audio level monitoring
      if (this.audioLevelInterval) {
        clearInterval(this.audioLevelInterval);
        this.audioLevelInterval = null;
      }
      
      // Close WebSocket
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
      
      // Stop media stream
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(track => track.stop());
        this.mediaStream = null;
      }
      
      // Cleanup audio processor
      if (this.audioProcessor) {
        this.audioProcessor.cleanup();
        this.audioProcessor = null;
      }

      // Stop performance monitoring
      if (this.performanceMonitor) {
        this.performanceMonitor.stop();
        this.performanceMonitor = null;
      }

      this.isConnected = false;
      this.sessionId = null;

      this.callbacks.onConnectionChange(false);
      console.log('Disconnected from voice chat service');
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  }
}
