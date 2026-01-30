import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'secondary';
  size?: 'sm' | 'default' | 'lg' | 'icon';
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'default', 
  size = 'default', 
  className = '', 
  ...props 
}) => {
  const baseStyles = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 disabled:pointer-events-none";
  
  const variants = {
    default: "bg-white text-black hover:bg-zinc-200 shadow-sm",
    secondary: "bg-zinc-800 text-zinc-100 hover:bg-zinc-700 shadow-sm",
    outline: "border border-zinc-700 bg-transparent hover:bg-zinc-800 text-zinc-100 shadow-sm",
    ghost: "hover:bg-zinc-800 text-zinc-100",
    destructive: "bg-red-900 text-red-100 hover:bg-red-800",
  };
  
  const sizes = {
    sm: "h-8 px-3 text-xs",
    default: "h-10 py-2 px-4",
    lg: "h-12 px-8 text-base",
    icon: "h-9 w-9",
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`} 
      {...props}
    >
      {children}
    </button>
  );
};
