import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const OrderDispatchAnimation: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const { lang } = useStore();

  if (prefersReduced) {
    return (
      <div
        aria-label="Order placed successfully"
        className="fixed inset-0 z-[9999] bg-white flex flex-col items-center justify-center p-6 text-center"
      >
        <div className="w-16 h-16 rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-md">
          <Check className="w-8 h-8" />
        </div>
        <h2 className="mt-4 font-serif text-2xl font-semibold text-[#0B1B2B]">
          {lang === 'bn' ? 'অর্ডার সফলভাবে সম্পন্ন হয়েছে' : 'Order placed successfully'}
        </h2>
      </div>
    );
  }

  return (
    <div
      aria-label="Order dispatch animation"
      className="fixed inset-0 z-[9999] bg-[#FAF9F6] flex flex-col items-center justify-center overflow-hidden select-none px-4"
    >
      <div className="relative w-full max-w-2xl h-60 flex items-center justify-center overflow-hidden">
        {/* Road horizon hairline */}
        <div className="absolute bottom-14 inset-x-4 h-px bg-black/15" />

        {/* Parcel Box:
            0.0-1.2s (0.00-0.24): off-screen left, hidden
            1.2-1.8s (0.24-0.36): slides in from left edge
            1.8-2.4s (0.36-0.48): hops up in an arc toward van back
            2.4-2.7s (0.48-0.54): drops cleanly into van back & disappears behind door */}
        <motion.div
          initial={{ x: '-55vw', y: -8, scale: 1, opacity: 0 }}
          animate={{
            x: ['-55vw', '-55vw', '-125px', '-48px', '-12px'],
            y: [-8, -8, -8, -74, -22],
            scale: [1, 1, 1, 0.96, 0.72],
            opacity: [0, 0, 1, 1, 0],
          }}
          transition={{
            duration: 5.0,
            times: [0, 0.24, 0.36, 0.48, 0.54],
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ willChange: 'transform, opacity' }}
          className="absolute bottom-16 z-20 w-12 h-12"
        >
          <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
            <rect
              x="4"
              y="8"
              width="40"
              height="34"
              rx="4"
              fill="#C59B38"
              stroke="#0B1B2B"
              strokeWidth="2"
            />
            <path d="M4 18h40" stroke="#0B1B2B" strokeWidth="2" />
            <rect x="20" y="8" width="8" height="34" fill="#0B1B2B" opacity="0.85" />
          </svg>
        </motion.div>

        {/* Delivery Van:
            0.0-1.2s (0.00-0.24): drives in from left edge to center, slowing smoothly
            1.2-2.7s (0.24-0.54): parked at center while parcel loads & door closes
            2.7-3.2s (0.54-0.64): short pause + small van suspension bounce
            3.2-5.0s (0.64-1.00): drives out to the right with speed lines, rotating wheels & small bounce */}
        <motion.div
          initial={{ x: '-65vw', y: 0 }}
          animate={{
            x: ['-65vw', '0vw', '0vw', '0vw', '0vw', '72vw'],
            y: [0, 0, 0, -6, 0, -3],
          }}
          transition={{
            duration: 5.0,
            times: [0, 0.24, 0.54, 0.59, 0.64, 1],
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ willChange: 'transform' }}
          className="relative z-10 w-56 sm:w-64"
        >
          {/* Speed lines appearing on departure (3.2s -> 5.0s) */}
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: [0, 0, 1, 0.9], x: [10, 10, -18, -28] }}
            transition={{ duration: 5.0, times: [0, 0.64, 0.72, 1] }}
            style={{ willChange: 'transform, opacity' }}
            className="absolute -left-14 top-12 space-y-2"
          >
            <div className="w-10 h-0.5 bg-[#C59B38] rounded-full" />
            <div className="w-14 h-0.5 bg-[#0B1B2B]/40 rounded-full" />
            <div className="w-8 h-0.5 bg-[#C59B38] rounded-full" />
          </motion.div>

          <svg viewBox="0 0 240 120" className="w-full h-auto overflow-visible" aria-hidden="true">
            {/* Cargo body */}
            <rect x="24" y="22" width="128" height="66" rx="8" fill="#0B1B2B" />
            {/* Gold academic stripe */}
            <rect x="24" y="64" width="128" height="6" fill="#C59B38" />
            {/* Brand badge */}
            <rect x="52" y="34" width="72" height="22" rx="4" fill="#132A42" />
            <text
              x="88"
              y="49"
              textAnchor="middle"
              fill="#C59B38"
              fontSize="11"
              fontWeight="700"
              fontFamily="serif"
            >
              ELITE
            </text>

            {/* Rear cargo door: opens as van stops (0.9s->1.2s), stays open during load (1.2s->2.4s), closes shut (2.4s->2.7s) */}
            <motion.rect
              x="18"
              y="26"
              width="8"
              height="60"
              rx="2"
              fill="#C59B38"
              initial={{ rotate: 0 }}
              animate={{ rotate: [0, 0, -78, -78, 0] }}
              transition={{ duration: 5.0, times: [0, 0.18, 0.24, 0.48, 0.54] }}
              style={{ transformOrigin: '24px 26px', willChange: 'transform' }}
            />

            {/* Cab */}
            <path d="M152 36h36c6 0 12 4 16 12l10 18v22h-62V36z" fill="#132A42" />
            {/* Windshield */}
            <path d="M162 44h24c4 0 8 3 10 8l6 12h-40V44z" fill="#E4E4E7" />

            {/* Front & Rear Spinning Wheels */}
            <motion.g
              animate={{ rotate: [0, 720, 720, 720, 1980] }}
              transition={{ duration: 5.0, times: [0, 0.24, 0.54, 0.64, 1], ease: 'linear' }}
              style={{ transformOrigin: '64px 92px', willChange: 'transform' }}
            >
              <circle cx="64" cy="92" r="16" fill="#111827" />
              <circle cx="64" cy="92" r="7" fill="#C59B38" />
              <path d="M64 85v14M57 92h14" stroke="#0B1B2B" strokeWidth="2" />
            </motion.g>

            <motion.g
              animate={{ rotate: [0, 720, 720, 720, 1980] }}
              transition={{ duration: 5.0, times: [0, 0.24, 0.54, 0.64, 1], ease: 'linear' }}
              style={{ transformOrigin: '182px 92px', willChange: 'transform' }}
            >
              <circle cx="182" cy="92" r="16" fill="#111827" />
              <circle cx="182" cy="92" r="7" fill="#C59B38" />
              <path d="M182 85v14M175 92h14" stroke="#0B1B2B" strokeWidth="2" />
            </motion.g>
          </svg>
        </motion.div>
      </div>

      {/* Packing Status Text (emphasized during 2.7s - 3.2s pause & throughout dispatch) */}
      <motion.p
        initial={{ opacity: 0.7, scale: 0.98 }}
        animate={{
          opacity: [0.85, 0.85, 1, 1, 0.9],
          scale: [1, 1, 1.05, 1, 1],
        }}
        transition={{ duration: 5.0, times: [0, 0.52, 0.58, 0.64, 1] }}
        style={{ willChange: 'transform, opacity' }}
        className="text-base font-medium text-[#0B1B2B] mt-2"
      >
        {lang === 'bn' ? 'আপনার অর্ডার প্যাক করা হচ্ছে...' : 'Packing your order...'}
      </motion.p>
    </div>
  );
};
