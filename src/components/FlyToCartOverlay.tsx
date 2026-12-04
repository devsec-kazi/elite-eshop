import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

export const FlyToCartOverlay: React.FC = () => {
  const { flyItem } = useStore();
  const prefersReduced = useReducedMotion();

  if (!flyItem || prefersReduced) return null;

  const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-cart-target="true"]'));
  const visibleTarget = targets.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });

  const endRect = visibleTarget?.getBoundingClientRect() ?? {
    left: window.innerWidth - 48,
    top: 16,
    width: 32,
    height: 32,
  };

  const startX = flyItem.fromRect.left + flyItem.fromRect.width / 2 - 22;
  const startY = flyItem.fromRect.top + flyItem.fromRect.height / 2 - 22;
  const endX = endRect.left + endRect.width / 2 - 22;
  const endY = endRect.top + endRect.height / 2 - 22;
  const midX = (startX + endX) / 2;
  const midY = Math.min(startY, endY) - 64;

  return (
    <motion.div
      key={flyItem.id}
      initial={{ x: startX, y: startY, scale: 1, opacity: 0.95 }}
      animate={{
        x: [startX, midX, endX],
        y: [startY, midY, endY],
        scale: [1, 0.72, 0.25],
        opacity: [0.95, 0.95, 0.2],
      }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      style={{ willChange: 'transform, opacity' }}
      className="fixed top-0 left-0 z-[70] w-11 h-11 rounded-lg overflow-hidden shadow-lg border border-[#C59B38] pointer-events-none bg-white"
    >
      <img src={flyItem.image} alt="" className="w-full h-full object-cover" />
    </motion.div>
  );
};
