import { PERFORMANCE, FEATURES } from '../config/environment.js';

/**
 * PerformanceMonitor tracks and optimizes real-time performance
 * Ensures low latency and smooth user experience
 */
export class PerformanceMonitor {
  constructor() {
    this.metrics = {
      latency: {
        current: 0,
        average: 0,
        min: Infinity,
        max: 0,
        history: [],
        target: PERFORMANCE.targetLatency
      },
      audio: {
        processedChunks: 0,
        droppedChunks: 0,
        avgProcessingTime: 0,
        bufferUnderruns: 0
      },
      network: {
        messagesSent: 0,
        messagesReceived: 0,
        bytesTransferred: 0,
        connectionDrops: 0
      },
      user: {
        interruptions: 0,
        voiceActivations: 0,
        silencePeriods: 0,
        sessionDuration: 0
      }
    };
    
    this.startTime = Date.now();
    this.lastUpdateTime = this.startTime;
    this.callbacks = new Set();
    
    // Performance optimization flags
    this.optimizations = {
      adaptiveBuffering: true,
      dynamicQuality: true,
      predictiveLoading: true,
      backgroundProcessing: true
    };
    
    if (FEATURES.PERFORMANCE_MONITORING) {
      this.startMonitoring();
    }
  }
  
  /**
   * Start performance monitoring
   */
  startMonitoring() {
    // Monitor every second
    this.monitoringInterval = setInterval(() => {
      this.updateMetrics();
      this.checkPerformanceThresholds();
      this.notifyCallbacks();
    }, 1000);
    
    // Monitor frame rate
    this.frameMonitoring = this.startFrameMonitoring();
    
    console.log('📊 Performance monitoring started');
  }
  
  /**
   * Record latency measurement
   * @param {number} latency - Latency in milliseconds
   */
  recordLatency(latency) {
    const metrics = this.metrics.latency;
    
    metrics.current = latency;
    metrics.history.push({
      value: latency,
      timestamp: Date.now()
    });
    
    // Keep only last 50 measurements
    if (metrics.history.length > 50) {
      metrics.history.shift();
    }
    
    // Update statistics
    metrics.min = Math.min(metrics.min, latency);
    metrics.max = Math.max(metrics.max, latency);
    metrics.average = metrics.history.reduce((sum, m) => sum + m.value, 0) / metrics.history.length;
    
    // Trigger adaptive optimizations
    if (latency > PERFORMANCE.maxLatency) {
      this.triggerLatencyOptimization();
    }
  }
  
  /**
   * Record audio processing metrics
   * @param {Object} audioMetrics 
   */
  recordAudioMetrics(audioMetrics) {
    const metrics = this.metrics.audio;
    
    metrics.processedChunks += audioMetrics.processedChunks || 0;
    metrics.droppedChunks += audioMetrics.droppedChunks || 0;
    
    if (audioMetrics.processingTime) {
      const alpha = 0.1;
      metrics.avgProcessingTime = 
        metrics.avgProcessingTime * (1 - alpha) + audioMetrics.processingTime * alpha;
    }
    
    if (audioMetrics.bufferUnderrun) {
      metrics.bufferUnderruns++;
    }
  }
  
  /**
   * Record network activity
   * @param {string} type - 'sent' or 'received'
   * @param {number} bytes - Number of bytes
   */
  recordNetworkActivity(type, bytes = 0) {
    const metrics = this.metrics.network;
    
    if (type === 'sent') {
      metrics.messagesSent++;
    } else if (type === 'received') {
      metrics.messagesReceived++;
    }
    
    metrics.bytesTransferred += bytes;
  }
  
  /**
   * Record user interaction
   * @param {string} type - Type of interaction
   */
  recordUserInteraction(type) {
    const metrics = this.metrics.user;
    
    switch (type) {
      case 'interruption':
        metrics.interruptions++;
        break;
      case 'voice_activation':
        metrics.voiceActivations++;
        break;
      case 'silence':
        metrics.silencePeriods++;
        break;
    }
  }
  
  /**
   * Update session metrics
   */
  updateMetrics() {
    const now = Date.now();
    this.metrics.user.sessionDuration = now - this.startTime;
    this.lastUpdateTime = now;
  }
  
  /**
   * Check performance thresholds and trigger optimizations
   */
  checkPerformanceThresholds() {
    const { latency, audio } = this.metrics;
    
    // Check latency threshold
    if (latency.average > PERFORMANCE.targetLatency) {
      this.suggestOptimizations('latency');
    }
    
    // Check audio processing efficiency
    const dropRate = audio.droppedChunks / (audio.processedChunks + audio.droppedChunks);
    if (dropRate > 0.05) { // 5% drop rate threshold
      this.suggestOptimizations('audio');
    }
    
    // Check buffer underruns
    if (audio.bufferUnderruns > 5) {
      this.suggestOptimizations('buffering');
    }
  }
  
  /**
   * Trigger latency optimization strategies
   */
  triggerLatencyOptimization() {
    if (FEATURES.DEBUG_LOGGING) {
      console.warn('🐌 High latency detected, applying optimizations...');
    }
    
    // Reduce audio buffer size
    if (this.optimizations.adaptiveBuffering) {
      this.optimizeAudioBuffering();
    }
    
    // Reduce audio quality temporarily
    if (this.optimizations.dynamicQuality) {
      this.optimizeAudioQuality();
    }
  }
  
  /**
   * Optimize audio buffering
   */
  optimizeAudioBuffering() {
    // This would communicate with AudioProcessor to reduce buffer sizes
    this.notifyCallbacks({
      type: 'optimization',
      action: 'reduce_buffer_size',
      reason: 'high_latency'
    });
  }
  
  /**
   * Optimize audio quality
   */
  optimizeAudioQuality() {
    // This would temporarily reduce audio quality to improve latency
    this.notifyCallbacks({
      type: 'optimization',
      action: 'reduce_quality',
      reason: 'high_latency'
    });
  }
  
  /**
   * Suggest optimizations based on performance issues
   * @param {string} issue - Type of performance issue
   */
  suggestOptimizations(issue) {
    const suggestions = {
      latency: [
        'Reduce audio buffer size',
        'Enable hardware acceleration',
        'Close other browser tabs',
        'Check network connection'
      ],
      audio: [
        'Reduce microphone sensitivity',
        'Enable noise cancellation',
        'Check microphone hardware',
        'Restart audio system'
      ],
      buffering: [
        'Increase buffer size',
        'Check system resources',
        'Reduce background processes',
        'Update audio drivers'
      ]
    };
    
    if (FEATURES.DEBUG_LOGGING) {
      console.warn(`⚠️ Performance issue detected: ${issue}`);
      console.log('💡 Suggestions:', suggestions[issue]);
    }
  }
  
  /**
   * Start frame rate monitoring
   */
  startFrameMonitoring() {
    let frameCount = 0;
    let lastTime = performance.now();
    
    const countFrame = (currentTime) => {
      frameCount++;
      
      if (currentTime - lastTime >= 1000) {
        const fps = Math.round((frameCount * 1000) / (currentTime - lastTime));
        
        if (fps < 30) { // Below 30 FPS threshold
          this.suggestOptimizations('rendering');
        }
        
        frameCount = 0;
        lastTime = currentTime;
      }
      
      requestAnimationFrame(countFrame);
    };
    
    requestAnimationFrame(countFrame);
  }
  
  /**
   * Add performance callback
   * @param {Function} callback 
   */
  addCallback(callback) {
    this.callbacks.add(callback);
  }
  
  /**
   * Remove performance callback
   * @param {Function} callback 
   */
  removeCallback(callback) {
    this.callbacks.delete(callback);
  }
  
  /**
   * Notify all callbacks
   * @param {Object} data 
   */
  notifyCallbacks(data = null) {
    const payload = data || {
      type: 'metrics_update',
      metrics: this.getMetrics()
    };
    
    this.callbacks.forEach(callback => {
      try {
        callback(payload);
      } catch (error) {
        console.error('Performance callback error:', error);
      }
    });
  }
  
  /**
   * Get current performance metrics
   * @returns {Object} metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      timestamp: Date.now(),
      uptime: Date.now() - this.startTime
    };
  }
  
  /**
   * Get performance summary
   * @returns {Object} summary
   */
  getSummary() {
    const { latency, audio, network, user } = this.metrics;
    
    return {
      latency: {
        current: latency.current,
        average: Math.round(latency.average),
        status: latency.average <= PERFORMANCE.targetLatency ? 'good' : 'poor'
      },
      audio: {
        efficiency: audio.processedChunks / (audio.processedChunks + audio.droppedChunks) * 100,
        avgProcessingTime: Math.round(audio.avgProcessingTime * 100) / 100
      },
      network: {
        totalMessages: network.messagesSent + network.messagesReceived,
        dataTransferred: this.formatBytes(network.bytesTransferred)
      },
      session: {
        duration: this.formatDuration(user.sessionDuration),
        interactions: user.voiceActivations + user.interruptions
      }
    };
  }
  
  /**
   * Format bytes for display
   * @param {number} bytes 
   * @returns {string}
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  /**
   * Format duration for display
   * @param {number} ms 
   * @returns {string}
   */
  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
  
  /**
   * Stop monitoring and cleanup
   */
  stop() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    
    this.callbacks.clear();
    
    console.log('📊 Performance monitoring stopped');
  }
}
