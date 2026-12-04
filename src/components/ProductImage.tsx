import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  eager = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1B2B] via-[#132A42] to-[#0B1B2B] text-[#F7F0DE] p-6 text-center">
        <GraduationCap className="w-10 h-10 text-[#C59B38] mb-2" aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide opacity-90 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
