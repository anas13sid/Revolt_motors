const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { GeminiLiveService } = require('./services/geminiLiveService');
const { SessionManager } = require('./services/sessionManager');
const { AudioProcessor } = require('./utils/audioProcessor');

const app = express();
const server = http.createServer(app);

// Configuration
const PORT = process.env.PORT || 3001;
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:5173'];

// Middleware
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client/dist')));

// Services
const sessionManager = new SessionManager();
const audioProcessor = new AudioProcessor();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Create new voice session
app.post('/session/create', async (req, res) => {
  try {
    const sessionId = sessionManager.createSession();
    res.json({ 
      sessionId,
      wsUrl: `ws://localhost:${PORT}/ws`,
      status: 'created'
    });
  } catch (error) {
    console.error('Error creating session:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// Get session status
app.get('/session/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const session = sessionManager.getSession(sessionId);
  
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }
  
  res.json({
    sessionId,
    status: session.status,
    createdAt: session.createdAt,
    lastActivity: session.lastActivity
  });
});

// WebSocket server for real-time communication
const wss = new WebSocket.Server({ 
  server,
  path: '/ws'
});

wss.on('connection', async (ws, req) => {
  console.log('New WebSocket connection established');
  
  let sessionId = null;
  let geminiService = null;
  
  // Handle incoming messages
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      
      switch (message.type) {
        case 'session_init':
          sessionId = message.sessionId;
          const session = sessionManager.getSession(sessionId);
          
          if (!session) {
            ws.send(JSON.stringify({
              type: 'error',
              error: 'Invalid session ID'
            }));
            return;
          }
          
          // Initialize Gemini Live service
          geminiService = new GeminiLiveService({
            apiKey: process.env.GEMINI_API_KEY,
            model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-live-001',
            onMessage: (geminiMessage) => {
              // Forward Gemini messages to client
              ws.send(JSON.stringify({
                type: 'gemini_message',
                data: geminiMessage
              }));
            },
            onError: (error) => {
              console.error('Gemini service error:', error);
              ws.send(JSON.stringify({
                type: 'error',
                error: 'Gemini service error'
              }));
            }
          });

          // Connect to Gemini immediately when session is initialized
          try {
            await geminiService.connect();
            console.log('Gemini connected for session:', sessionId);
          } catch (error) {
            console.error('Failed to connect to Gemini:', error);
            ws.send(JSON.stringify({
              type: 'error',
              error: 'Failed to connect to Gemini Live API'
            }));
          }
          
          await geminiService.connect();
          sessionManager.updateSession(sessionId, { status: 'connected' });
          
          ws.send(JSON.stringify({
            type: 'session_ready',
            sessionId
          }));
          break;
          
        case 'audio_data':
          if (geminiService && message.data) {
            // Process and forward audio to Gemini
            const processedAudio = audioProcessor.processInputAudio(message.data);
            await geminiService.sendAudio(processedAudio);
            
            // Update session activity
            if (sessionId) {
              sessionManager.updateSession(sessionId, { lastActivity: new Date() });
            }
          }
          break;
          
        case 'text_message':
          if (geminiService && message.text) {
            await geminiService.sendText(message.text);
            
            if (sessionId) {
              sessionManager.updateSession(sessionId, { lastActivity: new Date() });
            }
          }
          break;
          
        case 'interrupt':
          if (geminiService) {
            await geminiService.interrupt();
          }
          break;

        case 'voice_activity_end':
          if (geminiService) {
            // Complete the current audio turn to trigger Gemini response
            await geminiService.completeAudioTurn();
          }
          break;

        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error processing message:', error);
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Failed to process message'
      }));
    }
  });
  
  // Handle connection close
  ws.on('close', async () => {
    console.log('WebSocket connection closed');
    
    if (geminiService) {
      await geminiService.disconnect();
    }
    
    if (sessionId) {
      sessionManager.updateSession(sessionId, { status: 'disconnected' });
    }
  });
  
  // Handle errors
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
  
  // Send initial connection confirmation
  ws.send(JSON.stringify({
    type: 'connection_established',
    timestamp: new Date().toISOString()
  }));
});

// Serve React app for any non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

// Start server
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 WebSocket server available at ws://localhost:${PORT}/ws`);
  console.log(`🌐 Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
