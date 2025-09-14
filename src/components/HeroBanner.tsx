import React, { useState, useEffect } from 'react';
import { HeroSupplyOverlay } from './HeroSupplyOverlay';
import { HeroTextOverlay } from './HeroTextOverlay';

const HeroBanner: React.FC = () => {
  const [currentImageIndex, setCurrentImageIndex] = useState<number>(0);
  const [imageError, setImageError] = useState<string>('');
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const heroImages: string[] = [
    require('../images/hero-robot-1.png'),
    require('../images/hero-robot-2.png'),
    require('../images/hero-robot-3.png')
  ];

  // Auto-rotation every 10 seconds, continues even on hover
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => {
        const next = (prev + 1) % heroImages.length;
        console.log(`Auto-switching from image ${prev} to ${next}`);
        return next;
      });
    }, 10000);

    return () => clearInterval(interval);
  }, [heroImages.length]);

  const handleImageError = (index: number) => {
    console.error(`Failed to load image: ${heroImages[index]}`);
    setImageError(`Image ${index + 1} failed to load`);
  };

  const handleImageLoad = (index: number) => {
    console.log(`Successfully loaded image: ${heroImages[index]}`);
    setImageError('');
  };

  return (
    <div 
      className="relative w-full h-[280px] md:h-[350px] lg:h-[400px] mb-12 overflow-hidden rounded-2xl shadow-2xl"
      onMouseEnter={() => {
        setIsHovered(true);
        // Slide to next image on hover
        const nextIndex = (currentImageIndex + 1) % heroImages.length;
        setCurrentImageIndex(nextIndex);
        console.log(`Banner hovered - sliding to image ${nextIndex + 1}`);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        console.log('Banner hover ended');
      }}
    >

      {/* Image Display */}
      <div className="relative w-full h-full">
        {heroImages.map((image, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              index === currentImageIndex ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={image}
              alt={`Hero Robot ${index + 1}`}
              className="w-full h-full object-cover"
              style={{
                objectPosition: 'center'
              }}
              onError={() => handleImageError(index)}
              onLoad={() => handleImageLoad(index)}
            />
            {/* Fallback background if image fails */}
            <div 
              className="absolute inset-0 bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center"
              style={{ display: imageError ? 'flex' : 'none' }}
            >
              <div className="text-white text-center">
                <div className="text-4xl mb-4">🤖</div>
                <div>Robot Image {index + 1}</div>
                <div className="text-sm opacity-75">Image not found</div>
              </div>
            </div>
          </div>
        ))}


        {/* Navigation Arrows */}
        <button
          onClick={() => {
            const prev = currentImageIndex === 0 ? heroImages.length - 1 : currentImageIndex - 1;
            console.log(`Previous button clicked, going to ${prev}`);
            setCurrentImageIndex(prev);
          }}
          className="absolute left-4 top-1/2 transform -translate-y-1/2 w-12 h-12 bg-black/30 hover:bg-black/50 rounded-full flex items-center justify-center text-white transition-all duration-300 backdrop-blur-sm z-20"
        >
          ←
        </button>
        
        <button
          onClick={() => {
            const next = (currentImageIndex + 1) % heroImages.length;
            console.log(`Next button clicked, going to ${next}`);
            setCurrentImageIndex(next);
          }}
          className="absolute right-4 top-1/2 transform -translate-y-1/2 w-12 h-12 bg-black/30 hover:bg-black/50 rounded-full flex items-center justify-center text-white transition-all duration-300 backdrop-blur-sm z-20"
        >
          →
        </button>
      </div>

      {/* Supply Counter Overlay - Bottom Right */}
      <HeroSupplyOverlay />

      {/* Text Overlay - Bottom Left (only on 2nd and 3rd images) */}
      <HeroTextOverlay currentImageIndex={currentImageIndex} />

    </div>
  );
};

export default HeroBanner;