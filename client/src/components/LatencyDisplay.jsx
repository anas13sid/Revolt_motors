import React from 'react';
import { Clock } from 'lucide-react';

function LatencyDisplay({ latency }) {
  const getLatencyColor = () => {
    if (latency < 1000) return 'text-green-600';
    if (latency < 2000) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getLatencyLabel = () => {
    if (latency < 1000) return 'Excellent';
    if (latency < 2000) return 'Good';
    return 'Slow';
  };

  return (
    <div className="flex items-center space-x-2 text-sm">
      <Clock className="w-4 h-4 text-gray-400" />
      <span className="text-gray-600">
        {latency}ms
      </span>
      <span className={`font-medium ${getLatencyColor()}`}>
        {getLatencyLabel()}
      </span>
    </div>
  );
}

export default LatencyDisplay;
