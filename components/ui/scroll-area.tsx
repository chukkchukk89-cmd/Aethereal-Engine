import React from 'react';

interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {}

export const ScrollArea: React.FC<ScrollAreaProps> = ({ className, children, ...props }) => (
  <div className={`overflow-auto ${className}`} {...props}>
    {children}
  </div>
);
