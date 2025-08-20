import React from 'react';
import { AlertCircle, X } from 'lucide-react';

function ErrorDisplay({ error, onDismiss }) {
  if (!error) return null;

  return (
    <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
      <div className="flex items-start">
        <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 mr-3 flex-shrink-0" />
        <div className="flex-1">
          <h3 className="text-sm font-medium text-red-800">
            Connection Error
          </h3>
          <p className="mt-1 text-sm text-red-700">
            {error}
          </p>
          <div className="mt-3">
            <button
              onClick={onDismiss}
              className="text-sm text-red-800 hover:text-red-900 font-medium"
            >
              Try again
            </button>
          </div>
        </div>
        <button
          onClick={onDismiss}
          className="ml-3 text-red-400 hover:text-red-500"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

export default ErrorDisplay;
