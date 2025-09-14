// Theme Context for collection-specific themes
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
  CollectionTheme, 
  getCollectionTheme, 
  getThemeVariables,
  applyThemeToElement 
} from '../theme/collectionThemes';

interface ThemeContextType {
  currentTheme: CollectionTheme | null;
  setCollectionTheme: (rarity: string) => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [currentTheme, setCurrentTheme] = useState<CollectionTheme | null>(null);

  const setCollectionTheme = (rarity: string) => {
    const theme = getCollectionTheme(rarity);
    setCurrentTheme(theme);
    
    // Apply theme variables to document root
    const variables = getThemeVariables(theme);
    Object.entries(variables).forEach(([key, value]) => {
      document.documentElement.style.setProperty(key, value);
    });
  };

  const resetTheme = () => {
    setCurrentTheme(null);
    
    // Remove theme variables from document root
    const variableNames = [
      '--collection-primary',
      '--collection-hover',
      '--collection-light',
      '--collection-gradient-from',
      '--collection-gradient-to',
      '--collection-bg-active',
      '--collection-bg-hover',
      '--collection-text-primary',
      '--collection-text-secondary',
    ];
    
    variableNames.forEach(name => {
      document.documentElement.style.removeProperty(name);
    });
  };

  useEffect(() => {
    // Clean up on unmount
    return () => {
      resetTheme();
    };
  }, []);

  const value = {
    currentTheme,
    setCollectionTheme,
    resetTheme
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

// Hook specifically for collection-based themes
export const useCollectionTheme = (rarity?: string) => {
  const { currentTheme, setCollectionTheme, resetTheme } = useTheme();
  
  useEffect(() => {
    if (rarity) {
      setCollectionTheme(rarity);
    }
    
    return () => {
      // Don't reset on cleanup to avoid flashing
    };
  }, [rarity, setCollectionTheme]);
  
  return {
    theme: currentTheme,
    setTheme: setCollectionTheme,
    resetTheme
  };
};