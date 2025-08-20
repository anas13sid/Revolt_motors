import React from 'react';
import { useVoiceChat } from '../contexts/VoiceChatContext';
import MicrophoneButton from './MicrophoneButton';
import StatusIndicator from './StatusIndicator';
import ErrorDisplay from './ErrorDisplay';
import AudioVisualizer from './AudioVisualizer';
import { MicOff, Phone, PhoneOff } from 'lucide-react';

function VoiceChat() {
  const {
    isConnected,
    isConnecting,
    isRecording,
    isSpeaking,
    error,
    audioLevel,
    connect,
    disconnect,
    startRecording,
    stopRecording,
    interrupt,
    clearError
  } = useVoiceChat();

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error) {
      console.error('Connection failed:', error);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnect();
    } catch (error) {
      console.error('Disconnect failed:', error);
    }
  };

  const handleMicrophoneToggle = async () => {
    if (isRecording) {
      await stopRecording();
    } else {
      await startRecording();
    }
  };

  const handleInterrupt = async () => {
    if (isSpeaking) {
      await interrupt();
    }
  };



  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Error Display */}
      {error && (
        <ErrorDisplay 
          error={error} 
          onDismiss={clearError}
        />
      )}

      {/* Main Chat Interface */}
      <div className="card">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-revolt-red rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-lg">R</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Rev Assistant</h1>
              <p className="text-gray-600">Your Revolt Motors AI companion</p>
            </div>
          </div>
          
          <StatusIndicator
            isConnected={isConnected}
            isConnecting={isConnecting}
          />
        </div>

        {/* Connection Controls */}
        {!isConnected ? (
          <div className="text-center py-8">
            <div className="mb-6">
              <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Phone className="w-12 h-12 text-gray-400" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Ready to chat with Rev?
              </h2>
              <p className="text-gray-600 mb-6">
                Connect to start your voice conversation with our AI assistant
              </p>
            </div>
            
            <button
              onClick={handleConnect}
              disabled={isConnecting}
              className="btn-primary"
            >
              {isConnecting ? 'Connecting...' : 'Start Voice Chat'}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Audio Visualizer */}
            <div className="flex justify-center">
              <AudioVisualizer 
                audioLevel={audioLevel}
                isRecording={isRecording}
                isSpeaking={isSpeaking}
              />
            </div>

            {/* Microphone Controls */}
            <div className="flex justify-center space-x-4">
              <MicrophoneButton
                isRecording={isRecording}
                isConnected={isConnected}
                onClick={handleMicrophoneToggle}
              />
              
              {isSpeaking && (
                <button
                  onClick={handleInterrupt}
                  className="btn-secondary flex items-center space-x-2"
                  title="Interrupt AI"
                >
                  <MicOff className="w-5 h-5" />
                  <span>Interrupt</span>
                </button>
              )}
            </div>

            {/* Status Text */}
            <div className="text-center">
              {isRecording ? (
                <p className="text-revolt-red font-medium">
                  🎤 Listening... Speak now or click to stop
                </p>
              ) : isSpeaking ? (
                <p className="text-blue-600 font-medium">
                  🔊 Rev is speaking... Click interrupt to stop
                </p>
              ) : (
                <p className="text-gray-600">
                  Click the microphone to start talking
                </p>
              )}
            </div>

            {/* End Chat Button */}
            <div className="flex justify-center">
              <button
                onClick={handleDisconnect}
                className="btn-secondary flex items-center space-x-2 text-red-600 hover:bg-red-50"
              >
                <PhoneOff className="w-5 h-5" />
                <span>End Chat</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="mt-6 text-center text-sm text-gray-500">
        <p>
          💡 <strong>Tips:</strong> Speak naturally, you can interrupt Rev at any time, 
          and try asking about Revolt Motors electric motorcycles!
        </p>
      </div>
    </div>
  );
}

export default VoiceChat;
