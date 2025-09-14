import React from 'react';

interface HeroTextOverlayProps {
  currentImageIndex: number;
  className?: string;
}

export const HeroTextOverlay: React.FC<HeroTextOverlayProps> = ({ 
  currentImageIndex, 
  className = "" 
}) => {
  // Only show on 2nd and 3rd images (index 1 and 2)
  if (currentImageIndex !== 1 && currentImageIndex !== 2) {
    return null;
  }

  return (
    <div className={`absolute bottom-0 left-0 ${className}`}>
      {/* Gradient black strip background - matches right strip height */}
      <div 
        className="px-6 rounded-tr-lg backdrop-blur-sm flex items-center justify-center"
        style={{
          background: 'linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.7) 50%, rgba(0,0,0,0.4) 100%)',
          height: '50px',
          minWidth: '500px'
        }}
      >
        <p 
          className="text-sm leading-tight font-medium hero-text" 
          style={{ 
            color: '#ffffff !important',
            textShadow: 'none !important',
            WebkitTextFillColor: '#ffffff !important'
          }}
        >
          <strong>Machines of war.</strong> Each robot carries its own power, its own purpose, its own path
          to revenge. Which warrior will you command?
        </p>
      </div>
    </div>
  );
};