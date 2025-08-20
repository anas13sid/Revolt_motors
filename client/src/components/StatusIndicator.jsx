import React from 'react';
import { Wifi, WifiOff, Loader } from 'lucide-react';

function StatusIndicator({ isConnected, isConnecting }) {
  if (isConnecting) {
    return (
      <div className="status-indicator status-connecting">
        <Loader className="w-4 h-4 animate-spin mr-2" />
        Connecting...
      </div>
    );
  }

  if (isConnected) {
    return (
      <div className="status-indicator status-connected">
        <Wifi className="w-4 h-4 mr-2" />
        Connected
      </div>
    );
  }

  return (
    <div className="status-indicator status-disconnected">
      <WifiOff className="w-4 h-4 mr-2" />
      Disconnected
    </div>
  );
}

export default StatusIndicator;
