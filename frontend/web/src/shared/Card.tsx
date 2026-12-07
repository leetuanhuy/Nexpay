import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '' }) => {
  return (
    <div
      className={`rounded-xl p-6 bg-white border border-slate-200 ${className}`}
    >
      {children}
    </div>
  );
};
