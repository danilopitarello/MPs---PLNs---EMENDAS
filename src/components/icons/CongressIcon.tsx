import React from "react";

export const CongressIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M10 4v10" />
    <path d="M14 4v10" />
    <path d="M2 16h20" />
    <path d="M2 16C5 12 9 12 12 16" />
    <path d="M12 16C15 20 19 20 22 16" />
  </svg>
);
