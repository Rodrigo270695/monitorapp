import React from 'react';
import { Text, TextProps } from 'react-native';

interface SafeTextProps extends TextProps {
  children: React.ReactNode;
}

export const SafeText: React.FC<SafeTextProps> = ({ children, ...props }) => {
  // Función para convertir cualquier valor a string de forma segura
  const safeString = (value: any): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return value.toString();
    if (typeof value === 'boolean') return value.toString();
    if (Array.isArray(value)) return value.join('');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  };

  // Función para procesar children de forma segura
  const processChildren = (children: React.ReactNode): React.ReactNode => {
    if (typeof children === 'string') {
      return safeString(children);
    }
    
    if (typeof children === 'number') {
      return safeString(children);
    }
    
    if (Array.isArray(children)) {
      return children.map((child, index) => {
        if (typeof child === 'string' || typeof child === 'number') {
          return safeString(child);
        }
        return child;
      });
    }
    
    return children;
  };

  return (
    <Text {...props}>
      {processChildren(children)}
    </Text>
  );
};

