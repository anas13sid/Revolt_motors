import React from 'react';
import { VoiceChatProvider } from './contexts/VoiceChatContext';
import VoiceChat from './components/VoiceChat';
import Header from './components/Header';
import Footer from './components/Footer';

function App() {
  return (
    <VoiceChatProvider>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center p-4">
          <VoiceChat />
        </main>
        <Footer />
      </div>
    </VoiceChatProvider>
  );
}

export default App;
