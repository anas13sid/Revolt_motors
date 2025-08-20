import React from 'react';
import { Mic, MicOff } from 'lucide-react';

function MicrophoneButton({ isRecording, isConnected, onClick }) {
  const getButtonClass = () => {
    if (!isConnected) {
      return 'microphone-button microphone-disabled';
    }
    return `microphone-button ${isRecording ? 'microphone-active' : 'microphone-inactive'}`;
  };

  const getIcon = () => {
    if (isRecording) {
      return <MicOff className="w-8 h-8" />;
    }
    return <Mic className="w-8 h-8" />;
  };

  return (
    <button
      onClick={onClick}
      disabled={!isConnected}
      className={getButtonClass()}
      title={isRecording ? 'Stop recording' : 'Start recording'}
    >
      {getIcon()}
    </button>
  );
}

export default MicrophoneButton;
