# Revolt Voice Chat - Gemini Live API Implementation

A real-time conversational voice interface using the Gemini Live API, replicating the functionality of the Revolt Motors chatbot.

## Features

- **Real-time Voice Conversation**: Low-latency voice interaction with AI
- **Interruption Handling**: Users can interrupt the AI while it's speaking
- **Multi-language Support**: Natural conversation in various languages
- **Server-to-Server Architecture**: Secure WebSocket communication
- **Native Audio Processing**: High-quality speech synthesis and recognition

## Architecture

```
Client (React) <--WebRTC--> Server (Node.js/Express) <--WebSocket--> Gemini Live API
```

- **Frontend**: React application with WebRTC for audio streaming
- **Backend**: Node.js/Express server with WebSocket proxy to Gemini Live API
- **AI**: Gemini Live API with native audio dialog model

## Prerequisites

- Node.js 16 or higher
- Google API key with Gemini Live API access
- Modern web browser with WebRTC support

## Quick Start

1. **Clone and Install**
   ```bash
   git clone <repository-url>
   cd revolt-voice-chat
   npm run setup
   ```

2. **Configure API Key**
   - Get your Gemini API key from [Google AI Studio](https://aistudio.google.com/)
   - Edit `.env` file and replace `your_gemini_api_key_here` with your actual API key

3. **Test Setup**
   ```bash
   npm run test:setup
   ```

4. **Run Application**
   ```bash
   npm run dev
   ```

5. **Open Browser**
   - Navigate to `http://localhost:3000`
   - Allow microphone access when prompted
   - Click "Start Voice Chat" and begin talking with Rev!

## Configuration

### Environment Variables

- `GEMINI_API_KEY`: Your Google API key for Gemini Live API
- `GEMINI_MODEL`: Model to use (default: gemini-2.5-flash-preview-native-audio-dialog)
- `PORT`: Server port (default: 3001)
- `CLIENT_PORT`: Client development port (default: 3000)

### Audio Settings

- Input: 16kHz, 16-bit, mono PCM
- Output: 24kHz, 16-bit, mono PCM
- Low-latency streaming with voice activity detection

## API Endpoints

- `GET /health` - Health check
- `POST /session/create` - Create new voice session
- `WS /ws` - WebSocket connection for real-time communication

## Development

### Project Structure

```
revolt-voice-chat/
├── server/                 # Backend Node.js/Express
│   ├── index.js           # Main server file
│   ├── routes/            # API routes
│   ├── services/          # Business logic
│   └── utils/             # Utility functions
├── client/                # Frontend React app
│   ├── src/
│   ├── public/
│   └── package.json
├── package.json           # Root package.json
└── README.md
```

### Available Scripts

- `npm run setup` - Automated setup and installation
- `npm run dev` - Start both server and client in development mode
- `npm run test:setup` - Validate configuration and test functionality
- `npm run server:dev` - Start only the server with nodemon
- `npm run client:dev` - Start only the client
- `npm run build` - Build client for production
- `npm run start` - Start server in production mode

## Testing

For comprehensive testing instructions, see [TESTING.md](TESTING.md).

### Quick Tests

1. **Latency Test**: Measure response time (target: < 2 seconds)
2. **Interruption Test**: Interrupt Rev while speaking
3. **Multi-language Test**: Try different languages
4. **Audio Quality Test**: Test in various conditions

### Performance Monitoring

The application includes built-in performance monitoring:
- Real-time latency display
- Audio processing metrics
- Network activity tracking
- Automatic optimization suggestions

## Troubleshooting

### Common Issues

1. **Setup Issues**
   ```bash
   npm run test:setup  # Diagnose configuration problems
   ```

2. **Microphone Access Denied**
   - Ensure HTTPS or localhost
   - Check browser permissions
   - Try different browser

3. **High Latency (> 2 seconds)**
   - Check network connection
   - Verify API key quota
   - Close other browser tabs
   - Try different Gemini model

4. **Audio Quality Issues**
   - Check microphone settings
   - Test microphone in other apps
   - Verify browser audio support
   - Try different audio device

5. **Connection Problems**
   - Verify server is running on port 3001
   - Check firewall settings
   - Test WebSocket connectivity
   - Review browser console for errors

### Rate Limits

The free tier of Gemini Live API has strict rate limits:
- **Development**: Use `gemini-2.0-flash-live-001` for extensive testing
- **Production**: Use `gemini-2.5-flash-preview-native-audio-dialog` for best quality
- **Monitoring**: Check API usage in Google AI Studio

## License

MIT License - see LICENSE file for details.
