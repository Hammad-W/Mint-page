// Twitter Support Widget for VNTG NFT Platform
// Bottom-right floating widget for minting help

import React, { useState } from 'react';

interface TwitterSupportWidgetProps {
  position?: 'bottom-right' | 'bottom-left';
  twitterHandle?: string;
  className?: string;
}

export const TwitterSupportWidget: React.FC<TwitterSupportWidgetProps> = ({
  position = 'bottom-right',
  twitterHandle = 'VNTGRobots',
  className = ''
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  const positionClasses = {
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4'
  };

  const twitterUrl = `https://twitter.com/${twitterHandle}`;
  const dmUrl = `https://twitter.com/messages/compose?recipient_id=${twitterHandle}`;

  if (!isVisible) return null;

  return (
    <div className={`fixed ${positionClasses[position]} z-50 ${className}`}>
      <div className="relative">
        {/* Expanded Help Card */}
        {isExpanded && (
          <div className="absolute bottom-16 right-0 w-80 bg-white rounded-lg shadow-xl border border-gray-200 p-4 mb-2 transform transition-all duration-300 ease-out">
            <div className="flex justify-between items-start mb-3">
              <h3 className="text-lg font-semibold text-gray-900">
                🤝 Need Help with Minting?
              </h3>
              <button
                onClick={() => setIsExpanded(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-3 text-sm text-gray-700">
              <p>
                Having trouble minting your VNTG NFT? Our team is here to help guide you step-by-step!
              </p>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <h4 className="font-medium text-blue-900 mb-2">📋 Common Issues We Help With:</h4>
                <ul className="text-blue-800 text-xs space-y-1">
                  <li>• Wallet connection problems</li>
                  <li>• Transaction errors</li>
                  <li>• Whitelist verification</li>
                  <li>• Phase timing questions</li>
                  <li>• Payment issues</li>
                </ul>
              </div>
              
              <div className="flex space-x-2">
                <a
                  href={dmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white text-center py-2 px-3 rounded-lg font-medium transition-colors"
                >
                  💬 Send DM
                </a>
                <a
                  href={twitterUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-center py-2 px-3 rounded-lg font-medium transition-colors"
                >
                  🐦 Follow Us
                </a>
              </div>
              
              <div className="text-xs text-gray-500 text-center border-t pt-2">
                <p>💡 Response time: Usually within 30 minutes</p>
                <p>🕐 Support hours: 9 AM - 9 PM UTC</p>
              </div>
            </div>
          </div>
        )}

        {/* Floating Action Button */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`
            relative group
            w-14 h-14 bg-gradient-to-r from-blue-500 to-purple-600 
            hover:from-blue-600 hover:to-purple-700
            text-white rounded-full shadow-lg hover:shadow-xl
            transform transition-all duration-300 ease-out
            hover:scale-110 active:scale-95
            flex items-center justify-center
            border-2 border-white
            ${isExpanded ? 'rotate-180' : 'rotate-0'}
          `}
          title="Need help with minting?"
        >
          {isExpanded ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84"/>
            </svg>
          )}
          
          {/* Notification Dot */}
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
            <span className="text-xs text-white font-bold">?</span>
          </div>
        </button>

        {/* Tooltip for collapsed state */}
        {!isExpanded && (
          <div className="absolute bottom-full right-0 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <div className="bg-gray-900 text-white text-xs rounded-lg py-2 px-3 whitespace-nowrap">
              Need help with minting?
              <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-900"></div>
            </div>
          </div>
        )}
      </div>

      {/* Dismiss option */}
      {isExpanded && (
        <button
          onClick={() => setIsVisible(false)}
          className="absolute -top-2 -left-2 w-6 h-6 bg-gray-200 hover:bg-gray-300 rounded-full text-gray-600 text-xs flex items-center justify-center transition-colors"
          title="Hide support widget"
        >
          ×
        </button>
      )}
    </div>
  );
};

// Compact version for mobile
export const CompactTwitterSupport: React.FC<{ twitterHandle?: string }> = ({ 
  twitterHandle = 'VNTGRobots' 
}) => {
  return (
    <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
      <div className="text-center">
        <p className="text-sm text-blue-900 mb-2">
          <span className="font-medium">Need help with minting?</span>
        </p>
        <p className="text-xs text-blue-700 mb-3">
          DM us on Twitter: <strong>@{twitterHandle}</strong><br/>
          We're here to guide you step-by-step.
        </p>
        <a
          href={`https://twitter.com/messages/compose?recipient_id=${twitterHandle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center space-x-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium py-2 px-4 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84"/>
          </svg>
          <span>Get Help</span>
        </a>
      </div>
    </div>
  );
};

export default TwitterSupportWidget;