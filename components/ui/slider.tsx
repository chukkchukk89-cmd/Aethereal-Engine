import React from 'react';

interface SliderProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  valueDisplay?: React.ReactNode;
}

export const Slider: React.FC<SliderProps> = ({ className, label, valueDisplay, ...props }) => {
  return (
    <div className={`space-y-3 ${className}`}>
      {(label || valueDisplay) && (
        <div className="flex justify-between text-xs font-mono uppercase tracking-wider text-zinc-400">
          <span>{label}</span>
          <span className="text-zinc-100">{valueDisplay}</span>
        </div>
      )}
      <div className="relative flex items-center select-none touch-none w-full h-5">
        <input
          type="range"
          className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white/50 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-110"
          {...props}
        />
      </div>
    </div>
  );
};
