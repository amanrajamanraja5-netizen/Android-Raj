import { useState, useRef, useEffect, useCallback } from "react";
import { Mic, MicOff, Power, PowerOff } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AudioStreamer } from "./lib/audio-streamer";
import { LiveSession, SessionState } from "./lib/live-session";
import AIVisualizer from "./components/AIVisualizer";

export default function App() {
  const [state, setState] = useState<SessionState>(SessionState.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);
  
  const audioStreamerRef = useRef<AudioStreamer | null>(null);
  const liveSessionRef = useRef<LiveSession | null>(null);

  // Initialize refs once
  useEffect(() => {
    audioStreamerRef.current = new AudioStreamer();
    liveSessionRef.current = new LiveSession({
      onStateChange: (newState) => setState(newState),
      onAudioData: (base64) => {
        audioStreamerRef.current?.addAudioChunk(base64);
      },
      onInterrupted: () => {
        audioStreamerRef.current?.stopPlayback();
      }
    });

    return () => {
      handleDisconnect();
    };
  }, []);

  const handleConnect = async () => {
    setError(null);
    try {
      if (!liveSessionRef.current) return;
      
      await liveSessionRef.current.connect();
      // Only start monitoring after connection is open (handled inside connect or via state change)
    } catch (err) {
      setError("Failed to connect to Zoya. Check your mic and API key.");
      console.error(err);
    }
  };

  // Start monitoring when we reach LISTENING state
  useEffect(() => {
    if (state === SessionState.LISTENING && !audioStreamerRef.current?.startMonitoring) {
        // This is a bit tricky since we want to start mic if we transition to listening
    }
    
    // Better logic: if state becomes LISTENING, start mic if not already
    const startMic = async () => {
        if (state === SessionState.LISTENING) {
            try {
                await audioStreamerRef.current?.startMonitoring((base64) => {
                    liveSessionRef.current?.sendAudio(base64);
                });
            } catch (err) {
                setError("Microphone access denied.");
                handleDisconnect();
            }
        } else if (state === SessionState.DISCONNECTED) {
            audioStreamerRef.current?.stopMonitoring();
            audioStreamerRef.current?.stopPlayback();
        }
    };
    
    startMic();
  }, [state]);

  const handleDisconnect = useCallback(() => {
    liveSessionRef.current?.disconnect();
    audioStreamerRef.current?.stopMonitoring();
    audioStreamerRef.current?.stopPlayback();
  }, []);

  const toggleConnection = () => {
    if (state === SessionState.DISCONNECTED) {
      handleConnect();
    } else {
      handleDisconnect();
    }
  };

  return (
    <div className="fixed inset-0 bg-[#050505] text-white flex flex-col items-center justify-center overflow-hidden font-sans">
      {/* Background Ambience */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/10 blur-[100px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-900/10 blur-[100px] rounded-full" />
      </div>

      <header className="absolute top-12 left-0 w-full px-8 flex justify-between items-center z-20">
        <div>
          <h1 className="text-2xl font-light tracking-widest uppercase text-blue-400 underline-offset-8 underline decoration-blue-500/30">
            Zoya
          </h1>
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/40 mt-1">
            Realtime Voice Synthesis
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className={`text-[10px] uppercase font-bold tracking-tighter ${
              state === SessionState.DISCONNECTED ? 'text-red-500' : 'text-green-500'
            }`}>
              {state}
            </span>
            <div className="h-0.5 w-12 bg-white/10 mt-1 relative overflow-hidden">
                {state !== SessionState.DISCONNECTED && (
                    <motion.div 
                        initial={{ x: "-100%" }}
                        animate={{ x: "100%" }}
                        transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                        className="absolute inset-0 bg-blue-500"
                    />
                )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex flex-col items-center justify-center z-10">
        <AIVisualizer state={state} />
        
        <div className="mt-24 flex flex-col items-center gap-6">
           <AnimatePresence mode="wait">
            {state === SessionState.DISCONNECTED ? (
                <motion.button
                    key="connect"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    onClick={toggleConnection}
                    className="group relative flex items-center justify-center"
                >
                    <div className="absolute inset-0 bg-blue-500 blur-xl opacity-20 group-hover:opacity-40 transition-opacity" />
                    <div className="relative w-20 h-20 rounded-full border border-white/20 flex items-center justify-center bg-white/5 hover:bg-white/10 transition-colors">
                        <Power className="w-8 h-8 text-blue-400" />
                    </div>
                    <span className="absolute -bottom-10 text-[10px] uppercase tracking-[0.4em] text-white/50 w-max">
                        Wake Up Zoya
                    </span>
                </motion.button>
            ) : (
                <motion.button
                    key="disconnect"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    onClick={toggleConnection}
                    className="group relative flex items-center justify-center"
                >
                    <div className="absolute inset-0 bg-red-500 blur-xl opacity-20 group-hover:opacity-40 transition-opacity" />
                    <div className="relative w-20 h-20 rounded-full border border-white/20 flex items-center justify-center bg-white/5 hover:bg-white/10 transition-colors">
                        <PowerOff className="w-8 h-8 text-red-500" />
                    </div>
                </motion.button>
            )}
           </AnimatePresence>
        </div>

        {error && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8 px-4 py-2 bg-red-900/20 border border-red-500/30 rounded-lg text-red-400 text-xs text-center max-w-xs"
          >
            {error}
          </motion.div>
        )}
      </main>

      <footer className="absolute bottom-12 w-full text-center px-8 text-white/20 text-[9px] uppercase tracking-[0.2em] z-10">
        Voice streaming active • 16khz in • 24khz out • {state === SessionState.DISCONNECTED ? 'Sleep Mode' : 'Live Sync'}
      </footer>

      {/* Futuristic Mesh Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-20" 
           style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #1a1a1a 1px, transparent 0)', backgroundSize: '40px 40px' }} />
    </div>
  );
}
