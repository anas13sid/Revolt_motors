import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { VoiceChatService } from '../services/VoiceChatService';

// Initial state
const initialState = {
  isConnected: false,
  isConnecting: false,
  isRecording: false,
  isSpeaking: false,
  sessionId: null,
  error: null,
  audioLevel: 0,
  service: null
};

// Action types
const ActionTypes = {
  SET_CONNECTING: 'SET_CONNECTING',
  SET_CONNECTED: 'SET_CONNECTED',
  SET_DISCONNECTED: 'SET_DISCONNECTED',
  SET_RECORDING: 'SET_RECORDING',
  SET_SPEAKING: 'SET_SPEAKING',
  SET_SESSION_ID: 'SET_SESSION_ID',
  SET_ERROR: 'SET_ERROR',
  SET_AUDIO_LEVEL: 'SET_AUDIO_LEVEL',
  SET_SERVICE: 'SET_SERVICE'
};

// Reducer
function voiceChatReducer(state, action) {
  switch (action.type) {
    case ActionTypes.SET_CONNECTING:
      return { ...state, isConnecting: action.payload, error: null };
    case ActionTypes.SET_CONNECTED:
      return { ...state, isConnected: action.payload, isConnecting: false, error: null };
    case ActionTypes.SET_DISCONNECTED:
      return { ...state, isConnected: false, isConnecting: false, isRecording: false, isSpeaking: false };
    case ActionTypes.SET_RECORDING:
      return { ...state, isRecording: action.payload };
    case ActionTypes.SET_SPEAKING:
      return { ...state, isSpeaking: action.payload };
    case ActionTypes.SET_SESSION_ID:
      return { ...state, sessionId: action.payload };
    case ActionTypes.SET_ERROR:
      return { ...state, error: action.payload, isConnecting: false };
    case ActionTypes.SET_AUDIO_LEVEL:
      return { ...state, audioLevel: action.payload };
    case ActionTypes.SET_SERVICE:
      return { ...state, service: action.payload };
    default:
      return state;
  }
}

// Context
const VoiceChatContext = createContext();

// Provider component
export function VoiceChatProvider({ children }) {
  const [state, dispatch] = useReducer(voiceChatReducer, initialState);

  // Initialize service
  useEffect(() => {
    const service = new VoiceChatService({
      onConnectionChange: (isConnected) => {
        dispatch({ type: ActionTypes.SET_CONNECTED, payload: isConnected });
      },
      onRecordingChange: (isRecording) => {
        dispatch({ type: ActionTypes.SET_RECORDING, payload: isRecording });
      },
      onSpeakingChange: (isSpeaking) => {
        dispatch({ type: ActionTypes.SET_SPEAKING, payload: isSpeaking });
      },
      onError: (error) => {
        dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
      },
      onAudioLevel: (level) => {
        dispatch({ type: ActionTypes.SET_AUDIO_LEVEL, payload: level });
      }
    });

    dispatch({ type: ActionTypes.SET_SERVICE, payload: service });

    return () => {
      service.disconnect();
    };
  }, []);

  // Actions
  const actions = {
    connect: async () => {
      if (!state.service) return;
      
      try {
        dispatch({ type: ActionTypes.SET_CONNECTING, payload: true });
        const sessionId = await state.service.connect();
        dispatch({ type: ActionTypes.SET_SESSION_ID, payload: sessionId });
      } catch (error) {
        dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
      }
    },

    disconnect: async () => {
      if (!state.service) return;
      
      try {
        await state.service.disconnect();
        dispatch({ type: ActionTypes.SET_DISCONNECTED });
        dispatch({ type: ActionTypes.SET_SESSION_ID, payload: null });
      } catch (error) {
        dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
      }
    },

    startRecording: async () => {
      if (!state.service || !state.isConnected) return;
      
      try {
        await state.service.startRecording();
      } catch (error) {
        dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
      }
    },

    stopRecording: async () => {
      if (!state.service) return;
      
      try {
        await state.service.stopRecording();
      } catch (error) {
        dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
      }
    },



    interrupt: async () => {
      if (!state.service || !state.isConnected) return;
      
      try {
        await state.service.interrupt();
      } catch (error) {
        dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
      }
    },

    clearError: () => {
      dispatch({ type: ActionTypes.SET_ERROR, payload: null });
    }
  };

  const value = {
    ...state,
    ...actions
  };

  return (
    <VoiceChatContext.Provider value={value}>
      {children}
    </VoiceChatContext.Provider>
  );
}

// Hook to use the context
export function useVoiceChat() {
  const context = useContext(VoiceChatContext);
  if (!context) {
    throw new Error('useVoiceChat must be used within a VoiceChatProvider');
  }
  return context;
}
