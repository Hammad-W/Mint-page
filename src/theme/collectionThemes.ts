// Collection-specific theme system
// Each collection has its own distinct color identity

export interface CollectionTheme {
  primary: string;
  hover: string;
  light: string;
  gradient: {
    from: string;
    to: string;
  };
  background: {
    active: string;
    hover: string;
  };
  text: {
    primary: string;
    secondary: string;
  };
}

export type CollectionType = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export const COLLECTION_THEMES: Record<CollectionType, CollectionTheme> = {
  COMMON: {
    primary: '#10B981', // Green
    hover: '#047857',   // Dark green
    light: 'rgba(16, 185, 129, 0.1)',
    gradient: {
      from: '#10B981',
      to: '#059669'
    },
    background: {
      active: 'rgba(16, 185, 129, 0.1)',
      hover: 'rgba(16, 185, 129, 0.2)'
    },
    text: {
      primary: '#10B981',
      secondary: '#059669'
    }
  },
  RARE: {
    primary: '#8B5CF6', // Purple
    hover: '#6D28D9',   // Dark purple
    light: 'rgba(139, 92, 246, 0.1)',
    gradient: {
      from: '#8B5CF6',
      to: '#7C3AED'
    },
    background: {
      active: 'rgba(139, 92, 246, 0.1)',
      hover: 'rgba(139, 92, 246, 0.2)'
    },
    text: {
      primary: '#8B5CF6',
      secondary: '#7C3AED'
    }
  },
  EPIC: {
    primary: '#EC4899', // Pink/Magenta
    hover: '#BE185D',   // Dark pink
    light: 'rgba(236, 72, 153, 0.1)',
    gradient: {
      from: '#EC4899',
      to: '#DB2777'
    },
    background: {
      active: 'rgba(236, 72, 153, 0.1)',
      hover: 'rgba(236, 72, 153, 0.2)'
    },
    text: {
      primary: '#EC4899',
      secondary: '#DB2777'
    }
  },
  LEGENDARY: {
    primary: '#F97316', // Orange
    hover: '#C2410C',   // Dark orange
    light: 'rgba(249, 115, 22, 0.1)',
    gradient: {
      from: '#F97316',
      to: '#EA580C'
    },
    background: {
      active: 'rgba(249, 115, 22, 0.1)',
      hover: 'rgba(249, 115, 22, 0.2)'
    },
    text: {
      primary: '#F97316',
      secondary: '#EA580C'
    }
  }
};

/**
 * Get theme for a specific collection
 */
export const getCollectionTheme = (rarity: string): CollectionTheme => {
  const normalizedRarity = rarity.toUpperCase() as CollectionType;
  return COLLECTION_THEMES[normalizedRarity] || COLLECTION_THEMES.COMMON;
};

/**
 * Get CSS custom properties for a collection theme
 */
export const getThemeVariables = (theme: CollectionTheme): Record<string, string> => {
  return {
    '--collection-primary': theme.primary,
    '--collection-hover': theme.hover,
    '--collection-light': theme.light,
    '--collection-gradient-from': theme.gradient.from,
    '--collection-gradient-to': theme.gradient.to,
    '--collection-bg-active': theme.background.active,
    '--collection-bg-hover': theme.background.hover,
    '--collection-text-primary': theme.text.primary,
    '--collection-text-secondary': theme.text.secondary,
  };
};

/**
 * Apply theme variables to an element
 */
export const applyThemeToElement = (element: HTMLElement, theme: CollectionTheme): void => {
  const variables = getThemeVariables(theme);
  Object.entries(variables).forEach(([key, value]) => {
    element.style.setProperty(key, value);
  });
};

/**
 * Get Tailwind gradient class for collection
 */
export const getTailwindGradient = (rarity: string): string => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return 'from-green-500 to-emerald-600';
    case 'RARE':
      return 'from-purple-500 to-violet-600';
    case 'EPIC':
      return 'from-pink-500 to-rose-600';
    case 'LEGENDARY':
      return 'from-orange-500 to-amber-600';
    default:
      return 'from-green-500 to-emerald-600';
  }
};

/**
 * Get Tailwind background color class for collection
 */
export const getTailwindBgColor = (rarity: string): string => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return 'bg-green-500 hover:bg-green-600';
    case 'RARE':
      return 'bg-purple-500 hover:bg-purple-600';
    case 'EPIC':
      return 'bg-pink-500 hover:bg-pink-600';
    case 'LEGENDARY':
      return 'bg-orange-500 hover:bg-orange-600';
    default:
      return 'bg-green-500 hover:bg-green-600';
  }
};

/**
 * Get Tailwind text color class for collection
 */
export const getTailwindTextColor = (rarity: string): string => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return 'text-green-500';
    case 'RARE':
      return 'text-purple-500';
    case 'EPIC':
      return 'text-pink-500';
    case 'LEGENDARY':
      return 'text-orange-500';
    default:
      return 'text-green-500';
  }
};

/**
 * Get Tailwind border color class for collection
 */
export const getTailwindBorderColor = (rarity: string): string => {
  switch (rarity.toUpperCase()) {
    case 'COMMON':
      return 'border-green-500';
    case 'RARE':
      return 'border-purple-500';
    case 'EPIC':
      return 'border-pink-500';
    case 'LEGENDARY':
      return 'border-orange-500';
    default:
      return 'border-green-500';
  }
};