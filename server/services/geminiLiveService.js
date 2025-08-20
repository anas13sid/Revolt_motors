const WebSocket = require('ws');

/**
 * GeminiLiveService handles WebSocket communication with Gemini Live API
 * Implements server-to-server architecture for real-time voice interaction
 */
class GeminiLiveService {
  constructor(options = {}) {
    this.apiKey = options.apiKey;
    this.model = options.model || 'gemini-2.5-flash-preview-native-audio-dialog';
    this.onMessage = options.onMessage || (() => {});
    this.onError = options.onError || (() => {});
    this.onConnect = options.onConnect || (() => {});
    this.onDisconnect = options.onDisconnect || (() => {});
    
    this.ws = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    
    // Configuration for Gemini Live API
    this.config = {
      response_modalities: ["AUDIO"],
      system_instruction: this.getSystemInstruction(),
      generation_config: {
        temperature: 0.7,
        max_output_tokens: 8192
      }
    };
    
    // Message queue for when connection is not ready
    this.messageQueue = [];
    this.isProcessingQueue = false;
  }
  
  /**
   * Get system instruction for the AI assistant
   * @returns {string} system instruction
   */
  getSystemInstruction() {
    return `You are Rev, a helpful and friendly AI assistant for Revolt Motors, an electric motorcycle company. 
    
    Key guidelines:
    - Keep responses brief and conversational since this is voice chat
    - Be enthusiastic about electric vehicles and sustainable transportation
    - Provide helpful information about Revolt Motors products when asked
    - Maintain a friendly, approachable tone
    - Avoid special characters that don't translate well to speech
    - If you don't know something specific about Revolt Motors, be honest and suggest they contact customer service
    
    You can help with:
    - General information about electric motorcycles
    - Revolt Motors product features and benefits
    - Sustainable transportation topics
    - General conversation and assistance
    
    Remember: This is a voice conversation, so speak naturally and keep responses concise.`;
  }
  
  /**
   * Connect to Gemini Live API
   * @returns {Promise<void>}
   */
  async connect() {
    if (this.isConnected) {
      console.log('Already connected to Gemini Live API');
      return;
    }
    
    try {
      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${this.apiKey}`;

      this.ws = new WebSocket(wsUrl);
      
      this.ws.on('open', () => {
        console.log('Connected to Gemini Live API');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        
        // Send initial setup message
        this.sendSetupMessage();
        
        // Process any queued messages
        this.processMessageQueue();
        
        this.onConnect();
      });
      
      this.ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleGeminiMessage(message);
        } catch (error) {
          console.error('Error parsing Gemini message:', error);
          this.onError(error);
        }
      });
      
      this.ws.on('close', (code, reason) => {
        console.log(`Gemini WebSocket closed: ${code} - ${reason}`);
        this.isConnected = false;
        this.onDisconnect();

        // Only attempt to reconnect for specific error codes
        if (code !== 1000 && code !== 1011 && code !== 1008 && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.attemptReconnect();
        } else if (code === 1011) {
          console.error('Quota exceeded - stopping reconnection attempts');
          this.onError(new Error('API quota exceeded. Please check your billing.'));
        } else if (code === 1008) {
          console.error('Authentication failed - stopping reconnection attempts');
          this.onError(new Error('Invalid API key or authentication failed.'));
        }
      });
      
      this.ws.on('error', (error) => {
        console.error('Gemini WebSocket error:', error);
        this.onError(error);
      });
      
    } catch (error) {
      console.error('Error connecting to Gemini Live API:', error);
      this.onError(error);
      throw error;
    }
  }
  
  /**
   * Send initial setup message to Gemini
   */
  sendSetupMessage() {
    const setupMessage = {
      setup: {
        model: `models/${this.model}`,
        generation_config: {
          response_modalities: ["AUDIO"],
          speech_config: {
            voice_config: {
              prebuilt_voice_config: {
                voice_name: "Puck"
              }
            }
          }
        },
        system_instruction: {
          parts: [{ text: this.getSystemInstruction() }]
        },
        tools: []
      }
    };

    console.log('📤 Sending setup message:', JSON.stringify(setupMessage, null, 2));
    this.sendToGemini(setupMessage);
  }
  
  /**
   * Handle incoming messages from Gemini
   * @param {Object} message 
   */
  handleGeminiMessage(message) {
    try {
      console.log('📥 Received Gemini message:', JSON.stringify(message, null, 2));

      // Handle different types of Gemini responses
      if (message.serverContent) {
        const content = message.serverContent;

        // Handle audio response
        if (content.modelTurn && content.modelTurn.parts) {
          for (const part of content.modelTurn.parts) {
            if (part.inlineData && part.inlineData.mimeType && part.inlineData.mimeType.startsWith('audio/')) {
              console.log('🔊 Received audio response from Gemini');
              this.onMessage({
                type: 'audio_response',
                data: part.inlineData.data,
                mimeType: part.inlineData.mimeType
              });
            }

            if (part.text) {
              console.log('📝 Received text response from Gemini:', part.text);
              this.onMessage({
                type: 'text_response',
                text: part.text
              });
            }
          }
        }

        // Handle turn completion
        if (content.turnComplete) {
          console.log('✅ Turn completed');
          this.onMessage({
            type: 'turn_complete'
          });
        }
      }

      // Handle setup completion
      if (message.setupComplete) {
        console.log('Gemini setup completed');
        this.onMessage({
          type: 'setup_complete'
        });
      }

      // Handle errors
      if (message.error) {
        console.error('Gemini API error:', message.error);
        this.onError(new Error(message.error.message || 'Gemini API error'));
      }

    } catch (error) {
      console.error('Error handling Gemini message:', error);
      this.onError(error);
    }
  }
  
  /**
   * Send audio data to Gemini
   * @param {Object} audioData 
   * @returns {Promise<void>}
   */
  async sendAudio(audioData) {
    console.log('🎤 Sending audio data:', {
      mimeType: audioData.mimeType,
      dataLength: audioData.data?.length,
      dataPreview: audioData.data?.substring(0, 50)
    });

    // For streaming audio, we need to accumulate chunks and send complete turns
    if (!this.currentAudioTurn) {
      this.currentAudioTurn = {
        role: "user",
        parts: []
      };
    }

    // Add audio chunk to current turn
    this.currentAudioTurn.parts.push({
      inlineData: {
        mimeType: audioData.mimeType || "audio/pcm",
        data: audioData.data
      }
    });

    // For now, send each chunk as a complete turn to get immediate responses
    const message = {
      clientContent: {
        turns: [{
          role: "user",
          parts: [{
            inlineData: {
              mimeType: audioData.mimeType || "audio/pcm",
              data: audioData.data
            }
          }]
        }],
        turnComplete: true
      }
    };

    return this.sendToGemini(message);
  }

  /**
   * Complete the current audio turn and trigger Gemini response
   */
  async completeAudioTurn() {
    if (!this.currentAudioTurn || this.currentAudioTurn.parts.length === 0) {
      return;
    }

    console.log('🎯 Completing audio turn with', this.currentAudioTurn.parts.length, 'parts');

    const message = {
      clientContent: {
        turns: [this.currentAudioTurn],
        turnComplete: true
      }
    };

    // Reset current turn
    this.currentAudioTurn = null;

    return this.sendToGemini(message);
  }
  
  /**
   * Send text message to Gemini
   * @param {string} text 
   * @returns {Promise<void>}
   */
  async sendText(text) {
    const message = {
      clientContent: {
        turns: [{
          role: "user",
          parts: [{ text }]
        }],
        turnComplete: true
      }
    };
    
    return this.sendToGemini(message);
  }
  
  /**
   * Send interrupt signal to Gemini
   * @returns {Promise<void>}
   */
  async interrupt() {
    const message = {
      clientContent: {
        interrupt: true
      }
    };
    
    return this.sendToGemini(message);
  }
  
  /**
   * Send message to Gemini WebSocket
   * @param {Object} message 
   * @returns {Promise<void>}
   */
  async sendToGemini(message) {
    if (!this.isConnected || !this.ws) {
      // Queue message if not connected
      this.messageQueue.push(message);
      console.log('Message queued - not connected to Gemini');
      return;
    }
    
    try {
      const jsonMessage = JSON.stringify(message);
      this.ws.send(jsonMessage);
    } catch (error) {
      console.error('Error sending message to Gemini:', error);
      this.onError(error);
      throw error;
    }
  }
  
  /**
   * Process queued messages
   */
  async processMessageQueue() {
    if (this.isProcessingQueue || this.messageQueue.length === 0) {
      return;
    }
    
    this.isProcessingQueue = true;
    
    while (this.messageQueue.length > 0 && this.isConnected) {
      const message = this.messageQueue.shift();
      try {
        await this.sendToGemini(message);
        // Small delay between messages
        await new Promise(resolve => setTimeout(resolve, 10));
      } catch (error) {
        console.error('Error processing queued message:', error);
        break;
      }
    }
    
    this.isProcessingQueue = false;
  }
  
  /**
   * Attempt to reconnect to Gemini
   */
  async attemptReconnect() {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`Attempting to reconnect to Gemini (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms`);
    
    setTimeout(async () => {
      try {
        await this.connect();
      } catch (error) {
        console.error('Reconnection failed:', error);
      }
    }, delay);
  }
  
  /**
   * Disconnect from Gemini Live API
   * @returns {Promise<void>}
   */
  async disconnect() {
    if (this.ws) {
      this.isConnected = false;
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    
    // Clear message queue
    this.messageQueue = [];
    
    console.log('Disconnected from Gemini Live API');
  }
  
  /**
   * Get connection status
   * @returns {Object} status
   */
  getStatus() {
    return {
      isConnected: this.isConnected,
      model: this.model,
      reconnectAttempts: this.reconnectAttempts,
      queuedMessages: this.messageQueue.length
    };
  }
}

module.exports = { GeminiLiveService };
