import { motion, AnimatePresence } from "motion/react";
import { SessionState } from "../lib/live-session";

interface AIVisualizerProps {
  state: SessionState;
}

export default function AIVisualizer({ state }: AIVisualizerProps) {
  const isIdle = state === SessionState.DISCONNECTED;
  const isConnecting = state === SessionState.CONNECTING;
  const isListening = state === SessionState.LISTENING;
  const isSpeaking = state === SessionState.SPEAKING;

  return (
    <div className="relative w-64 h-64 flex items-center justify-center">
      {/* Background Glow */}
      <motion.div
        className="absolute inset-0 rounded-full bg-blue-500/20 blur-3xl"
        animate={{
          scale: isSpeaking ? [1, 1.2, 1] : 1,
          opacity: isIdle ? 0.2 : [0.4, 0.6, 0.4],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Outer Rings */}
      <AnimatePresence>
        {(isListening || isSpeaking || isConnecting) && (
          <>
            <motion.div
              layoutId="ring-1"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ 
                scale: isSpeaking ? [1, 1.3, 1] : 1,
                opacity: 0.3,
                borderWidth: isConnecting ? "1px" : "2px"
              }}
              exit={{ scale: 1.5, opacity: 0 }}
              className="absolute inset-0 border border-blue-400/50 rounded-full"
              transition={{ duration: 1, repeat: Infinity }}
            />
            <motion.div
              layoutId="ring-2"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ 
                scale: isSpeaking ? [1, 1.5, 1] : 1.2,
                opacity: 0.2,
              }}
              exit={{ scale: 1.8, opacity: 0 }}
              className="absolute inset-0 border border-blue-300/30 rounded-full"
              transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
            />
          </>
        )}
      </AnimatePresence>

      {/* Core Sphere */}
      <motion.div
        className={`relative z-10 w-32 h-32 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(59,130,246,0.5)] ${
          isIdle ? 'bg-gray-800' : 'bg-gradient-to-br from-blue-400 to-blue-600'
        }`}
        animate={{
          scale: isSpeaking ? [1, 1.1, 1] : 1,
          rotate: isConnecting ? 360 : 0,
        }}
        transition={{
          scale: { duration: 0.4, repeat: Infinity },
          rotate: { duration: 2, repeat: Infinity, ease: "linear" },
        }}
      >
        {/* Core Detail */}
        <div className="w-24 h-24 rounded-full border border-white/20 flex items-center justify-center">
            <div className={`w-8 h-8 rounded-full ${isIdle ? 'bg-gray-600' : 'bg-white shadow-[0_0_20px_rgba(255,255,255,0.8)]'}`} />
        </div>
      </motion.div>

      {/* Waveform Visualization (simplified pulse) */}
      {isSpeaking && (
        <div className="absolute -bottom-20 flex items-end gap-1 h-12">
          {[...Array(8)].map((_, i) => (
            <motion.div
              key={i}
              className="w-1 bg-blue-400 rounded-full"
              animate={{ height: [4, Math.random() * 40 + 8, 4] }}
              transition={{ duration: 0.2, repeat: Infinity, delay: i * 0.05 }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
