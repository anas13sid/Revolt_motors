/**
 * Environment configuration for the client application
 */

// Development configuration
const development = {
  API_BASE_URL: 'http://localhost:3001',
  WS_BASE_URL: 'ws://localhost:3001',
  AUDIO_CONFIG: {
    sampleRate: 16000,
    channels: 1,
    bitDepth: 16,
    bufferSize: 4096
  },
  PERFORMANCE: {
    targetLatency: 1500, // 1.5 seconds target
    maxLatency: 3000,    // 3 seconds max acceptable
    audioChunkSize: 1024,
    vadSensitivity: 0.01
  }
};

// Production configuration
const production = {
  API_BASE_URL: window.location.origin,
  WS_BASE_URL: `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`,
  AUDIO_CONFIG: {
    sampleRate: 16000,
    channels: 1,
    bitDepth: 16,
    bufferSize: 2048 // Smaller buffer for lower latency in production
  },
  PERFORMANCE: {
    targetLatency: 1000, // 1 second target for production
    maxLatency: 2000,    // 2 seconds max acceptable
    audioChunkSize: 512,
    vadSensitivity: 0.015
  }
};

// Get current environment
const environment = import.meta.env.MODE || 'development';

// Export configuration based on environment
export const config = environment === 'production' ? production : development;

// Export individual configurations for convenience
export const API_BASE_URL = config.API_BASE_URL;
export const WS_BASE_URL = config.WS_BASE_URL;
export const AUDIO_CONFIG = config.AUDIO_CONFIG;
export const PERFORMANCE = config.PERFORMANCE;

// Feature flags
export const FEATURES = {
  ENHANCED_VAD: true,
  AUDIO_VISUALIZATION: true,
  PERFORMANCE_MONITORING: true,
  DEBUG_LOGGING: environment === 'development',
  TRANSCRIPT_PERSISTENCE: true
};

console.log(`🚀 Client running in ${environment} mode`);
console.log('📊 Configuration:', config);
