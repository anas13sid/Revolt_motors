import React from 'react';

function AudioVisualizer({ audioLevel, isRecording, isSpeaking }) {
  const getVisualizerClass = () => {
    if (isRecording || isSpeaking) {
      return 'audio-visualizer';
    }
    return 'audio-visualizer opacity-30';
  };

  const getBarHeight = (index) => {
    if (!isRecording && !isSpeaking) {
      return 4;
    }
    
    // Create a wave pattern based on audio level
    const baseHeight = 4;
    const maxHeight = 20;
    const waveOffset = index * 0.5;
    const animatedHeight = baseHeight + (audioLevel * maxHeight * Math.sin(Date.now() * 0.01 + waveOffset));
    
    return Math.max(baseHeight, Math.min(maxHeight, animatedHeight));
  };

  return (
    <div className={getVisualizerClass()}>
      {[...Array(5)].map((_, index) => (
        <div
          key={index}
          className="audio-bar"
          style={{
            height: `${getBarHeight(index)}px`,
            animationDelay: `${index * 0.1}s`
          }}
        />
      ))}
    </div>
  );
}

export default AudioVisualizer;
