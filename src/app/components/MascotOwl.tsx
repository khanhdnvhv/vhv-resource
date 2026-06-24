import { motion, AnimatePresence } from 'motion/react';
import { useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Star, Sparkles, Music } from 'lucide-react';

const PRIMARY = '#006dc0';
const PRIMARY_DARK = '#005a9e';

// ─── Mascot Moods ───────────────────────────────────────────
type MascotMood = 'normal' | 'happy' | 'love' | 'excited' | 'sleepy' | 'cool' | 'thinking' | 'party';

const MOODS: { mood: MascotMood; emoji: string; label: string; bubbleText: string; color: string }[] = [
  { mood: 'happy',    emoji: '😄', label: 'Vui vẻ',    bubbleText: 'Yay! Team BA hôm nay rất tuyệt!',     color: '#fbbf24' },
  { mood: 'love',     emoji: '😍', label: 'Yêu thích', bubbleText: 'Mình yêu team VHV lắm! ❤️',           color: '#f472b6' },
  { mood: 'excited',  emoji: '🤩', label: 'Phấn khích', bubbleText: 'Woww! Productivity tăng vọt!',        color: '#fb923c' },
  { mood: 'cool',     emoji: '😎', label: 'Cool',       bubbleText: 'BA thông minh, dự án thành công~',     color: '#60a5fa' },
  { mood: 'thinking', emoji: '🤔', label: 'Suy nghĩ',  bubbleText: 'Hmm... để mình phân tích workload...', color: '#a78bfa' },
  { mood: 'party',    emoji: '🥳', label: 'Party',      bubbleText: 'Đạt KPI rồi! Let\'s celebrate! 🎉',   color: '#34d399' },
  { mood: 'sleepy',   emoji: '😴', label: 'Buồn ngủ',  bubbleText: 'Zzz... Sprint vừa xong mệt quá...',   color: '#94a3b8' },
];

// ─── Dance System ───────────────────────────────────────────
interface DanceMove {
  name: string;
  emoji: string;
  label: string;
  color: string;
  duration: number; // seconds for one loop
  loops: number;
  bubbleText: string;
  // Keyframes for the mascot container
  x: number[];
  y: number[];
  rotate: number[];
  scale: number[];
  stepDuration: number; // duration per keyframe step
}

const DANCES: DanceMove[] = [
  {
    name: 'renegade', emoji: '🕺', label: 'Renegade', color: '#ec4899',
    duration: 2.4, loops: 3, bubbleText: '♪ Renegade Renegade! Cú mèo nhảy trend nè~',
    x: [0, -15, 0, 15, 0, -10, 10, 0],
    y: [0, -8, 0, -8, 0, -12, 0, -4],
    rotate: [0, -12, 0, 12, 0, -8, 8, 0],
    scale: [1, 0.95, 1.05, 0.95, 1, 1.08, 0.92, 1],
    stepDuration: 0.3,
  },
  {
    name: 'griddy', emoji: '🏈', label: 'The Griddy', color: '#8b5cf6',
    duration: 1.6, loops: 4, bubbleText: '♪ Hit the Griddy! Touchdown dance~',
    x: [0, 0, 0, 0, 0, 0],
    y: [0, -20, -2, -20, -2, 0],
    rotate: [0, -3, 3, -3, 3, 0],
    scale: [1, 0.88, 1.1, 0.88, 1.1, 1],
    stepDuration: 0.27,
  },
  {
    name: 'wednesday', emoji: '🖤', label: 'Wednesday', color: '#1f2937',
    duration: 3.2, loops: 2, bubbleText: '♪ Goo Goo Muck! Gothic owl dance~',
    x: [0, -20, -10, 0, 10, 20, 10, 0, -10, 0],
    y: [0, 0, -5, 0, -5, 0, -5, 0, -5, 0],
    rotate: [0, -15, -5, 0, 5, 15, 5, 0, -5, 0],
    scale: [1, 1, 0.95, 1, 0.95, 1, 0.95, 1, 0.95, 1],
    stepDuration: 0.32,
  },
  {
    name: 'gangnam', emoji: '🐴', label: 'Gangnam Style', color: '#06b6d4',
    duration: 2, loops: 3, bubbleText: '♪ Oppa Gangnam Style! 🐎',
    x: [0, 0, 0, 0, 0, 0, 0, 0],
    y: [0, -18, -4, -18, -4, -18, -4, 0],
    rotate: [0, 5, -5, 5, -5, 5, -5, 0],
    scale: [1, 0.85, 1.12, 0.85, 1.12, 0.85, 1.12, 1],
    stepDuration: 0.25,
  },
  {
    name: 'savage', emoji: '💃', label: 'Savage', color: '#f43f5e',
    duration: 2.8, loops: 2, bubbleText: '♪ Classy, bougie, ratchet~ Savage owl!',
    x: [0, -12, 0, 12, 0, -8, 8, -12, 12, 0],
    y: [0, -5, -10, -5, 0, -8, -3, -8, -3, 0],
    rotate: [0, -10, 0, 10, 0, -5, 5, -10, 10, 0],
    scale: [1, 1.05, 0.9, 1.05, 1, 0.95, 1.08, 0.95, 1.08, 1],
    stepDuration: 0.28,
  },
  {
    name: 'macarena', emoji: '🙌', label: 'Macarena', color: '#f59e0b',
    duration: 3, loops: 2, bubbleText: '♪ Heeey Macarena! Aight!',
    x: [0, 0, 0, 0, -5, 5, -10, 10, 0, 0],
    y: [0, -3, -3, -3, -3, -3, -8, -8, -15, 0],
    rotate: [0, 0, 0, 0, -5, 5, -10, 10, 0, 0],
    scale: [1, 1, 1, 1, 1, 1, 0.95, 0.95, 1.15, 1],
    stepDuration: 0.3,
  },
  {
    name: 'tiktok_vn', emoji: '🇻🇳', label: 'Trái Tim Em', color: '#ef4444',
    duration: 2.4, loops: 3, bubbleText: '♪ Trái tim em bên phải~ Yêu anh nhiều lắm!',
    x: [0, -8, 0, 8, 0, -5, 5, 0],
    y: [0, -6, -12, -6, 0, -10, -4, 0],
    rotate: [0, -8, 0, 8, 0, -5, 5, 0],
    scale: [1, 1.1, 0.9, 1.1, 1, 1.05, 0.95, 1],
    stepDuration: 0.3,
  },
  {
    name: 'say_so', emoji: '🎤', label: 'Say So', color: '#a855f7',
    duration: 3, loops: 2, bubbleText: '♪ Day to night to morning~ Say So owl style!',
    x: [0, -10, -18, -10, 0, 10, 18, 10, 0],
    y: [0, -4, 0, -4, -8, -4, 0, -4, 0],
    rotate: [0, -5, -10, -5, 0, 5, 10, 5, 0],
    scale: [1, 1.02, 1, 1.02, 1.06, 1.02, 1, 1.02, 1],
    stepDuration: 0.33,
  },
];

interface BurstParticle {
  id: number; x: number; y: number; emoji: string; angle: number; distance: number; size: number;
}

interface MusicNote {
  id: number; x: number; startY: number; emoji: string; delay: number; drift: number;
}

// ─── Mascot Component ─────────────────────────────────────────
export function MascotOwl() {
  const [mood, setMood] = useState<MascotMood>('normal');
  const [moodIndex, setMoodIndex] = useState(-1);
  const [showBubble, setShowBubble] = useState(false);
  const [burstParticles, setBurstParticles] = useState<BurstParticle[]>([]);
  const [clickCount, setClickCount] = useState(0);
  const [isSquished, setIsSquished] = useState(false);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [chatInviteShown, setChatInviteShown] = useState(false);
  const particleIdRef = useRef(0);
  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const mascotRef = useRef<HTMLDivElement>(null);
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number } | null>(null);

  // Dance state
  const [isDancing, setIsDancing] = useState(false);
  const [currentDance, setCurrentDance] = useState<DanceMove | null>(null);
  const [showDanceMenu, setShowDanceMenu] = useState(false);
  const [danceProgress, setDanceProgress] = useState(0);
  const [musicNotes, setMusicNotes] = useState<MusicNote[]>([]);
  const danceTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const noteIntervalRef = useRef<ReturnType<typeof setInterval>>();
  const progressIntervalRef = useRef<ReturnType<typeof setInterval>>();

  const currentMoodData = MOODS[moodIndex] || null;

  const spawnBurst = useCallback((emoji: string, _color: string) => {
    const newParticles: BurstParticle[] = [];
    const count = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < count; i++) {
      newParticles.push({
        id: particleIdRef.current++,
        x: 90 + Math.random() * 20, y: 80 + Math.random() * 20,
        emoji: ['✨', '⭐', '💫', emoji, '🌟', '💖', '🎵', '🔥', '🎉'][Math.floor(Math.random() * 9)],
        angle: (360 / count) * i + Math.random() * 30,
        distance: 60 + Math.random() * 50, size: 14 + Math.random() * 10,
      });
    }
    setBurstParticles(prev => [...prev, ...newParticles]);
    setTimeout(() => setBurstParticles(prev => prev.filter(p => !newParticles.find(np => np.id === p.id))), 1200);
  }, []);

  // ─── Dance Logic ────────────────────────────────────────────
  const startDance = useCallback((dance: DanceMove) => {
    if (isDancing) return;
    setIsDancing(true);
    setCurrentDance(dance);
    setShowDanceMenu(false);
    setDanceProgress(0);
    setMood('party');
    setMoodIndex(5);

    // Show speech bubble
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    setShowBubble(true);
    const rect = mascotRef.current?.getBoundingClientRect();
    if (rect) setBubblePos({ x: rect.left + rect.width / 2, y: rect.top - 10 });

    // Spawn initial burst
    spawnBurst(dance.emoji, dance.color);

    const totalDuration = dance.duration * dance.loops * 1000;

    // Music notes
    noteIntervalRef.current = setInterval(() => {
      setMusicNotes(prev => [...prev, {
        id: particleIdRef.current++,
        x: 60 + Math.random() * 80,
        startY: 180,
        emoji: ['🎵', '🎶', '♪', '♫', '🎤', dance.emoji][Math.floor(Math.random() * 6)],
        delay: 0,
        drift: (Math.random() - 0.5) * 40,
      }]);
    }, 350);

    // Progress bar
    const startTime = Date.now();
    progressIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      setDanceProgress(Math.min(elapsed / totalDuration, 1));
    }, 50);

    // End dance
    danceTimerRef.current = setTimeout(() => {
      setIsDancing(false);
      setCurrentDance(null);
      setDanceProgress(0);
      setShowBubble(false);
      setMusicNotes([]);
      if (noteIntervalRef.current) clearInterval(noteIntervalRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      spawnBurst('🎉', '#34d399');
    }, totalDuration);
  }, [isDancing, spawnBurst]);

  // Clean up music notes that are old
  useEffect(() => {
    if (musicNotes.length > 12) {
      setMusicNotes(prev => prev.slice(-12));
    }
  }, [musicNotes]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (danceTimerRef.current) clearTimeout(danceTimerRef.current);
      if (noteIntervalRef.current) clearInterval(noteIntervalRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, []);

  const handleClick = useCallback(() => {
    if (isDancing) return;

    // First click: show "Chat với mình nhé!" invite bubble
    if (!chatInviteShown) {
      setChatInviteShown(true);
      setClickCount(1);
      setIsSquished(true);
      setTimeout(() => setIsSquished(false), 300);

      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      setShowBubble(true);
      const rect = mascotRef.current?.getBoundingClientRect();
      if (rect) setBubblePos({ x: rect.left + rect.width / 2, y: rect.top - 10 });
      bubbleTimerRef.current = setTimeout(() => setShowBubble(false), 5000);
      spawnBurst('💬', '#006dc0');
      return;
    }

    // Second click (while invite bubble is showing): open chat panel
    if (chatInviteShown && showBubble && clickCount === 1) {
      setShowBubble(false);
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
      setIsSquished(true);
      setTimeout(() => setIsSquished(false), 300);
      spawnBurst('🦉', '#006dc0');
      window.dispatchEvent(new CustomEvent('open-mascot-chat'));
      setClickCount(2);
      return;
    }

    // Subsequent clicks: normal mood cycling
    const nextIndex = (moodIndex + 1) % MOODS.length;
    setMoodIndex(nextIndex);
    const nextMood = MOODS[nextIndex];
    setMood(nextMood.mood);
    setClickCount(c => c + 1);
    setIsSquished(true);
    setTimeout(() => setIsSquished(false), 300);

    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    setShowBubble(true);
    const rect = mascotRef.current?.getBoundingClientRect();
    if (rect) setBubblePos({ x: rect.left + rect.width / 2, y: rect.top - 10 });
    bubbleTimerRef.current = setTimeout(() => setShowBubble(false), 3500);
    spawnBurst(nextMood.emoji, nextMood.color);
  }, [moodIndex, spawnBurst, isDancing, chatInviteShown, showBubble, clickCount]);

  const handleDoubleClick = useCallback(() => {
    if (isDancing) return;
    const randomDance = DANCES[Math.floor(Math.random() * DANCES.length)];
    startDance(randomDance);
  }, [isDancing, startDance]);

  const handleRightClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (isDancing) return;
    setShowMoodPicker(prev => !prev);
  }, [isDancing]);

  const selectMood = useCallback((index: number) => {
    setMoodIndex(index); setMood(MOODS[index].mood); setShowMoodPicker(false);
    setIsSquished(true); setTimeout(() => setIsSquished(false), 300);
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    setShowBubble(true);
    const rect = mascotRef.current?.getBoundingClientRect();
    if (rect) setBubblePos({ x: rect.left + rect.width / 2, y: rect.top - 10 });
    bubbleTimerRef.current = setTimeout(() => setShowBubble(false), 3500);
    spawnBurst(MOODS[index].emoji, MOODS[index].color);
  }, [spawnBurst]);

  const getEyeExpression = () => {
    if (isDancing) return { leftPupil: 'M74 76 Q80 71 86 76', rightPupil: 'M114 76 Q120 71 126 76', type: 'arc' as const };
    switch (mood) {
      case 'happy': return { leftPupil: 'M74 76 Q80 72 86 76', rightPupil: 'M114 76 Q120 72 126 76', type: 'arc' as const };
      case 'love': return { leftPupil: '❤️', rightPupil: '❤️', type: 'heart' as const };
      case 'excited': return { leftPupil: '⭐', rightPupil: '⭐', type: 'star' as const };
      case 'sleepy': return { leftPupil: 'M70 80 L90 80', rightPupil: 'M110 80 L130 80', type: 'line' as const };
      case 'cool': return { leftPupil: 'cool', rightPupil: 'cool', type: 'shades' as const };
      case 'thinking': return { leftPupil: 'up', rightPupil: 'up', type: 'lookup' as const };
      case 'party': return { leftPupil: 'M74 76 Q80 71 86 76', rightPupil: 'M114 76 Q120 71 126 76', type: 'arc' as const };
      default: return { leftPupil: 'normal', rightPupil: 'normal', type: 'normal' as const };
    }
  };

  const getMouthExpression = () => {
    if (isDancing) return <path d="M86 94 Q100 112 114 94" fill="none" stroke={PRIMARY_DARK} strokeWidth="2" strokeLinecap="round" />;
    switch (mood) {
      case 'happy': case 'party':
        return <path d="M88 95 Q100 108 112 95" fill="none" stroke={PRIMARY_DARK} strokeWidth="1.5" strokeLinecap="round" />;
      case 'love':
        return <path d="M90 96 Q100 106 110 96" fill="#ff6b9d" stroke="#ff4081" strokeWidth="1" strokeLinecap="round" />;
      case 'excited':
        return <ellipse cx="100" cy="100" rx="8" ry="6" fill={PRIMARY_DARK} opacity="0.6" />;
      case 'sleepy':
        return <path d="M95 98 Q100 95 105 98" fill="none" stroke={PRIMARY_DARK} strokeWidth="1" strokeLinecap="round" opacity="0.4" />;
      case 'cool':
        return <path d="M92 97 Q100 103 108 97" fill="none" stroke={PRIMARY_DARK} strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />;
      case 'thinking':
        return <circle cx="107" cy="98" r="3.5" fill="none" stroke={PRIMARY_DARK} strokeWidth="1" opacity="0.5" />;
      default:
        return <path d="M92 97 Q100 102 108 97" fill="none" stroke={PRIMARY_DARK} strokeWidth="1" strokeLinecap="round" opacity="0.4" />;
    }
  };

  const eyeExpr = getEyeExpression();
  const glowColor = isDancing ? (currentDance?.color || PRIMARY) : (currentMoodData?.color || PRIMARY);
  const isChatInvite = chatInviteShown && clickCount === 1 && showBubble;
  const bubbleText = isChatInvite ? 'Chat với mình nhé!' : (isDancing && currentDance ? currentDance.bubbleText : currentMoodData?.bubbleText || '');
  const bubbleEmoji = isChatInvite ? '💬' : (isDancing && currentDance ? currentDance.emoji : currentMoodData?.emoji || '');

  // Compute mascot animate props
  const getMascotAnimate = () => {
    if (isDancing && currentDance) {
      return {
        x: currentDance.x,
        y: currentDance.y,
        rotate: currentDance.rotate,
        scale: currentDance.scale,
      };
    }
    return {
      x: 0,
      y: mood === 'sleepy' ? [0, -3, 0] : mood === 'excited' || mood === 'party' ? [0, -14, 0] : [0, -8, 0],
      rotate: mood === 'party' ? [0, -5, 5, -3, 3, 0] : 0,
      scale: isSquished ? [1, 0.85, 1.1, 1] : 1,
    };
  };

  const getMascotTransition = () => {
    if (isDancing && currentDance) {
      return {
        x: { duration: currentDance.duration, repeat: currentDance.loops - 1, ease: 'easeInOut' as const },
        y: { duration: currentDance.duration, repeat: currentDance.loops - 1, ease: 'easeInOut' as const },
        rotate: { duration: currentDance.duration, repeat: currentDance.loops - 1, ease: 'easeInOut' as const },
        scale: { duration: currentDance.duration, repeat: currentDance.loops - 1, ease: 'easeInOut' as const },
      };
    }
    return {
      x: { duration: 0 },
      y: { duration: mood === 'excited' ? 1.5 : 3, repeat: Infinity, ease: 'easeInOut' as const },
      rotate: { duration: 0.6, repeat: mood === 'party' ? Infinity : 0 },
      scale: { duration: 0.3 },
    };
  };

  return (
    <div className="relative w-[200px] h-[200px] shrink-0">
      {/* Outer glow ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: isDancing ? 3 : mood === 'party' ? 5 : 20, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 rounded-full"
        style={{ background: `conic-gradient(from 0deg, ${glowColor}40, transparent, ${glowColor}20, transparent, ${glowColor}40)` }}
      />
      {/* Inner glow ring */}
      <motion.div animate={{ rotate: -360 }} transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-2 rounded-full"
        style={{ background: `conic-gradient(from 180deg, transparent, ${PRIMARY}30, transparent, ${PRIMARY}15, transparent)` }}
      />
      {/* Pulsing glow */}
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: isDancing ? [0.4, 0.8, 0.4] : [0.3, 0.6, 0.3] }}
        transition={{ duration: isDancing ? 0.8 : mood === 'excited' ? 1.5 : 3, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-4 rounded-full"
        style={{ background: `radial-gradient(circle, ${glowColor}25, transparent 70%)` }}
      />

      {/* Disco floor effect when dancing */}
      {isDancing && (
        <motion.div
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{ background: `conic-gradient(from 0deg, ${currentDance?.color}30, #fbbf2430, #34d39930, #ec489930, #60a5fa30, ${currentDance?.color}30)` }}
        />
      )}

      {/* Speech Bubble via portal */}
      {showBubble && bubblePos && createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.7 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.7 }}
            transition={{ type: 'spring', bounce: 0.4, duration: 0.5 }}
            className="fixed pointer-events-none"
            style={{ zIndex: 99999, left: bubblePos.x, top: bubblePos.y, transform: 'translate(-50%, -100%)' }}
          >
            <div className="relative px-4 py-2.5 rounded-2xl bg-white shadow-xl border border-gray-200" style={{ maxWidth: 260 }}>
              <p className="text-[11px] text-gray-700 whitespace-normal" style={{ fontWeight: 500 }}>
                <span className="text-[16px] mr-1.5">{bubbleEmoji}</span>
                {bubbleText}
              </p>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white border-r border-b border-gray-200 rotate-45" />
            </div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}

      {/* Mood Picker Ring */}
      <AnimatePresence>
        {showMoodPicker && !isDancing && (
          <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}
            transition={{ type: 'spring', bounce: 0.3 }} className="absolute inset-0 z-40">
            <div className="absolute inset-0 rounded-full bg-black/10 backdrop-blur-sm" onClick={() => setShowMoodPicker(false)} />
            {MOODS.map((m, i) => {
              const angle = (360 / MOODS.length) * i - 90;
              const rad = (angle * Math.PI) / 180;
              const x = 100 + 110 * Math.cos(rad) - 18;
              const y = 100 + 110 * Math.sin(rad) - 18;
              return (
                <motion.button key={m.mood} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0 }} transition={{ delay: i * 0.05, type: 'spring', bounce: 0.4 }}
                  onClick={() => selectMood(i)}
                  className="absolute w-9 h-9 rounded-full bg-white shadow-lg border border-gray-200 flex items-center justify-center hover:scale-125 transition-transform cursor-pointer z-50"
                  style={{ left: x, top: y }} title={m.label}>
                  <span className="text-[18px]">{m.emoji}</span>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dance Menu */}
      <AnimatePresence>
        {showDanceMenu && !isDancing && (
          <motion.div initial={{ opacity: 0, scale: 0.8, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }} transition={{ type: 'spring', bounce: 0.3 }}
            className="absolute -right-[180px] top-0 z-50 w-[170px]">
            <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
              <div className="px-3 py-2 border-b border-gray-100 flex items-center gap-2">
                <span className="text-[13px]">💃</span>
                <span className="text-[11px] text-gray-600" style={{ fontWeight: 700 }}>Chọn điệu nhảy</span>
              </div>
              <div className="max-h-[280px] overflow-y-auto p-1.5 space-y-0.5">
                {DANCES.map(dance => (
                  <button key={dance.name} onClick={() => startDance(dance)}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-gray-50 transition-colors text-left cursor-pointer group">
                    <span className="text-[16px] group-hover:scale-125 transition-transform">{dance.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-gray-700 truncate" style={{ fontWeight: 600 }}>{dance.label}</p>
                      <p className="text-[9px] text-gray-400">{(dance.duration * dance.loops).toFixed(1)}s</p>
                    </div>
                    <div className="w-2 h-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: dance.color }} />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Burst particles */}
      <AnimatePresence>
        {burstParticles.map(p => {
          const rad = (p.angle * Math.PI) / 180;
          return (
            <motion.div key={p.id}
              initial={{ x: p.x, y: p.y, scale: 0, opacity: 1 }}
              animate={{ x: p.x + Math.cos(rad) * p.distance, y: p.y + Math.sin(rad) * p.distance, scale: [0, 1.3, 0.8], opacity: [1, 1, 0] }}
              exit={{ opacity: 0 }} transition={{ duration: 0.8 + Math.random() * 0.4, ease: 'easeOut' }}
              className="absolute pointer-events-none z-20" style={{ fontSize: p.size }}>
              {p.emoji}
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Floating music notes when dancing */}
      <AnimatePresence>
        {musicNotes.map(note => (
          <motion.div key={note.id}
            initial={{ x: note.x, y: note.startY, opacity: 0, scale: 0.5 }}
            animate={{ x: note.x + note.drift, y: -40, opacity: [0, 1, 1, 0], scale: [0.5, 1.2, 1, 0.8], rotate: [0, 15, -15, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.5, ease: 'easeOut' }}
            className="absolute pointer-events-none z-10"
            style={{ fontSize: 16 + Math.random() * 6 }}>
            {note.emoji}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Mascot container — CLICKABLE */}
      <motion.div
        animate={getMascotAnimate()}
        transition={getMascotTransition()}
        className="absolute inset-6 rounded-full overflow-hidden cursor-pointer select-none"
        style={{ boxShadow: `0 20px 60px ${glowColor}40, 0 8px 20px ${glowColor}20, inset 0 -4px 12px rgba(0,0,0,0.1)` }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleRightClick}
        whileHover={isDancing ? {} : { scale: 1.05 }}
        whileTap={isDancing ? {} : { scale: 0.92 }}
        title="Click: cảm xúc | Double-click: nhảy ngẫu nhiên | Chuột phải: chọn mood"
        ref={mascotRef}
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-blue-50 to-white flex items-center justify-center">
          <svg viewBox="0 0 200 200" className="w-full h-full" style={{ filter: 'drop-shadow(0 4px 8px rgba(0,109,192,0.2))' }}>
            <defs>
              <radialGradient id="bodyGrad" cx="50%" cy="40%" r="55%">
                <stop offset="0%" stopColor="#4dabf7" /><stop offset="60%" stopColor={PRIMARY} /><stop offset="100%" stopColor={PRIMARY_DARK} />
              </radialGradient>
              <radialGradient id="bellyGrad" cx="50%" cy="30%" r="50%">
                <stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#e8f4fd" />
              </radialGradient>
              <radialGradient id="eyeGrad" cx="40%" cy="35%" r="50%">
                <stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#f0f0f0" />
              </radialGradient>
              <radialGradient id="cheekL" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={mood === 'love' || isDancing ? '#ff4081' : '#ffa8c9'} stopOpacity={mood === 'love' || isDancing ? '0.8' : '0.6'} />
                <stop offset="100%" stopColor="#ffa8c9" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="0.4" /><stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
            </defs>

            <circle cx="100" cy="100" r="95" fill="url(#bellyGrad)" />
            <ellipse cx="100" cy="115" rx="58" ry="62" fill="url(#bodyGrad)" />
            <ellipse cx="100" cy="128" rx="36" ry="38" fill="url(#bellyGrad)" />
            <ellipse cx="100" cy="128" rx="36" ry="38" fill="url(#shine)" />

            <path d="M58 62 Q52 38 65 48 Q60 55 62 65Z" fill={PRIMARY} />
            <path d="M142 62 Q148 38 135 48 Q140 55 138 65Z" fill={PRIMARY} />
            <path d="M60 60 Q55 42 66 50" fill="none" stroke="#4dabf7" strokeWidth="2" />
            <path d="M140 60 Q145 42 134 50" fill="none" stroke="#4dabf7" strokeWidth="2" />

            {(mood === 'party' || isDancing) && (
              <>
                <polygon points="100,28 88,55 112,55" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1" />
                <circle cx="100" cy="28" r="4" fill="#ef4444" />
                <line x1="92" y1="40" x2="95" y2="48" stroke="#ec4899" strokeWidth="1.5" />
                <line x1="108" y1="40" x2="105" y2="48" stroke="#60a5fa" strokeWidth="1.5" />
              </>
            )}

            <ellipse cx="100" cy="82" rx="48" ry="42" fill="url(#bodyGrad)" />
            <ellipse cx="100" cy="85" rx="40" ry="34" fill="url(#bellyGrad)" opacity="0.9" />

            <ellipse cx="80" cy="80" rx="16" ry="17" fill="url(#eyeGrad)" stroke={PRIMARY_DARK} strokeWidth="1.5" />
            <ellipse cx="120" cy="80" rx="16" ry="17" fill="url(#eyeGrad)" stroke={PRIMARY_DARK} strokeWidth="1.5" />

            {eyeExpr.type === 'normal' && (<>
              <circle cx="82" cy="80" r="8" fill="#1a1a2e" /><circle cx="122" cy="80" r="8" fill="#1a1a2e" />
              <circle cx="85" cy="76" r="3.5" fill="white" /><circle cx="125" cy="76" r="3.5" fill="white" />
              <circle cx="80" cy="83" r="1.5" fill="white" opacity="0.7" /><circle cx="120" cy="83" r="1.5" fill="white" opacity="0.7" />
            </>)}
            {eyeExpr.type === 'arc' && (<>
              <path d={eyeExpr.leftPupil} fill="none" stroke="#1a1a2e" strokeWidth="2.5" strokeLinecap="round" />
              <path d={eyeExpr.rightPupil} fill="none" stroke="#1a1a2e" strokeWidth="2.5" strokeLinecap="round" />
            </>)}
            {eyeExpr.type === 'heart' && (<>
              <text x="80" y="85" textAnchor="middle" fontSize="16" dominantBaseline="central">❤️</text>
              <text x="120" y="85" textAnchor="middle" fontSize="16" dominantBaseline="central">❤️</text>
            </>)}
            {eyeExpr.type === 'star' && (<>
              <text x="80" y="85" textAnchor="middle" fontSize="16" dominantBaseline="central">⭐</text>
              <text x="120" y="85" textAnchor="middle" fontSize="16" dominantBaseline="central">⭐</text>
            </>)}
            {eyeExpr.type === 'line' && (<>
              <path d={eyeExpr.leftPupil} stroke="#1a1a2e" strokeWidth="2.5" strokeLinecap="round" />
              <path d={eyeExpr.rightPupil} stroke="#1a1a2e" strokeWidth="2.5" strokeLinecap="round" />
            </>)}
            {eyeExpr.type === 'shades' && (<>
              <rect x="62" y="68" width="36" height="22" rx="4" fill="#1a1a2e" opacity="0.85" />
              <rect x="102" y="68" width="36" height="22" rx="4" fill="#1a1a2e" opacity="0.85" />
              <rect x="98" y="76" width="4" height="4" rx="1" fill="#1a1a2e" opacity="0.85" />
              <rect x="66" y="72" width="10" height="4" rx="2" fill="white" opacity="0.3" />
              <rect x="106" y="72" width="10" height="4" rx="2" fill="white" opacity="0.3" />
            </>)}
            {eyeExpr.type === 'lookup' && (<>
              <circle cx="82" cy="75" r="8" fill="#1a1a2e" /><circle cx="122" cy="75" r="8" fill="#1a1a2e" />
              <circle cx="85" cy="72" r="3.5" fill="white" /><circle cx="125" cy="72" r="3.5" fill="white" />
            </>)}

            <path d="M95 92 L100 102 L105 92 Z" fill="#ffa726" stroke="#ff9800" strokeWidth="0.8" />
            <circle cx="65" cy="90" r={mood === 'love' || isDancing ? 10 : 8} fill="url(#cheekL)" />
            <circle cx="135" cy="90" r={mood === 'love' || isDancing ? 10 : 8} fill="url(#cheekL)" />
            {getMouthExpression()}

            {eyeExpr.type !== 'shades' && (<>
              <circle cx="80" cy="80" r="19" fill="none" stroke={PRIMARY_DARK} strokeWidth="2.5" opacity="0.3" />
              <circle cx="120" cy="80" r="19" fill="none" stroke={PRIMARY_DARK} strokeWidth="2.5" opacity="0.3" />
              <path d="M99 80 L101 80" stroke={PRIMARY_DARK} strokeWidth="2.5" opacity="0.3" />
              <path d="M61 78 L55 74" stroke={PRIMARY_DARK} strokeWidth="2" opacity="0.3" strokeLinecap="round" />
              <path d="M139 78 L145 74" stroke={PRIMARY_DARK} strokeWidth="2" opacity="0.3" strokeLinecap="round" />
            </>)}

            <path d="M42 110 Q30 100 35 125 Q38 140 48 145 Q44 130 45 120Z" fill={PRIMARY_DARK} opacity="0.7" />
            <path d="M158 110 Q170 100 165 125 Q162 140 152 145 Q156 130 155 120Z" fill={PRIMARY_DARK} opacity="0.7" />
            <ellipse cx="85" cy="172" rx="14" ry="6" fill="#ffa726" />
            <ellipse cx="115" cy="172" rx="14" ry="6" fill="#ffa726" />

            <rect x="148" y="118" width="14" height="18" rx="2" fill="white" stroke={PRIMARY} strokeWidth="1" transform="rotate(15, 155, 127)" opacity="0.8" />
            <line x1="151" y1="124" x2="160" y2="122" stroke={PRIMARY} strokeWidth="0.8" opacity="0.5" transform="rotate(15, 155, 127)" />
            <line x1="151" y1="128" x2="159" y2="126" stroke={PRIMARY} strokeWidth="0.8" opacity="0.5" transform="rotate(15, 155, 127)" />
            <line x1="151" y1="132" x2="157" y2="130" stroke={PRIMARY} strokeWidth="0.8" opacity="0.5" transform="rotate(15, 155, 127)" />

            {mood === 'sleepy' && !isDancing && (<>
              <text x="140" y="60" fontSize="12" fill={PRIMARY} opacity="0.6" style={{ fontWeight: 700 }}>z</text>
              <text x="150" y="48" fontSize="14" fill={PRIMARY} opacity="0.4" style={{ fontWeight: 700 }}>z</text>
              <text x="158" y="34" fontSize="16" fill={PRIMARY} opacity="0.2" style={{ fontWeight: 700 }}>z</text>
            </>)}

            <ellipse cx="90" cy="55" rx="25" ry="10" fill="white" opacity="0.15" />
          </svg>
        </div>
      </motion.div>

      {/* Floating particles */}
      {[
        { x: -10, y: 20, size: 6, delay: 0 }, { x: 170, y: 40, size: 5, delay: 1 },
        { x: 30, y: 160, size: 4, delay: 2 }, { x: 150, y: 150, size: 7, delay: 0.5 },
        { x: 0, y: 90, size: 3, delay: 1.5 }, { x: 180, y: 100, size: 4, delay: 2.5 },
      ].map((p, i) => (
        <motion.div key={i}
          animate={{ y: [0, -12, 0], opacity: [0.4, 0.8, 0.4], scale: [1, 1.2, 1] }}
          transition={{ duration: 2 + i * 0.3, repeat: Infinity, delay: p.delay, ease: 'easeInOut' }}
          className="absolute rounded-full"
          style={{ left: p.x, top: p.y, width: p.size, height: p.size,
            background: i % 2 === 0 ? glowColor : '#ffa726',
            boxShadow: `0 0 ${p.size * 2}px ${i % 2 === 0 ? glowColor : '#ffa726'}80`,
          }} />
      ))}

      {/* Sparkles */}
      <motion.div animate={{ rotate: [0, 15, -15, 0], scale: [1, 1.2, 1] }}
        transition={{ duration: 4, repeat: Infinity, delay: 0.5 }} className="absolute -top-1 right-2">
        <Sparkles className="w-5 h-5" style={{ color: glowColor }} />
      </motion.div>
      <motion.div animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.3, 1] }}
        transition={{ duration: 3, repeat: Infinity, delay: 1.5 }} className="absolute bottom-4 -left-2">
        <Star className="w-4 h-4" style={{ color: PRIMARY }} />
      </motion.div>

      {/* Dance Button */}
      <motion.button
        whileHover={{ scale: 1.2 }}
        whileTap={{ scale: 0.9 }}
        onClick={(e) => { e.stopPropagation(); setShowDanceMenu(prev => !prev); setShowMoodPicker(false); }}
        className="absolute -right-3 top-[50%] -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-lg border border-gray-200 flex items-center justify-center cursor-pointer z-30 hover:border-pink-300 transition-colors"
        title="Cho BAnalyst nhảy!"
        style={{ background: isDancing ? `linear-gradient(135deg, ${currentDance?.color}20, white)` : 'white' }}
      >
        <Music className="w-3.5 h-3.5" style={{ color: isDancing ? currentDance?.color : '#ec4899' }} />
      </motion.button>

      {/* Click hint */}
      {clickCount === 0 && !isDancing && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 2, repeat: Infinity, delay: 2 }}
          className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
          <span className="text-[10px] text-gray-400 px-2 py-1 rounded-full bg-white shadow-sm border border-gray-100" style={{ fontWeight: 500 }}>
            👆 Click vào mình nè!
          </span>
        </motion.div>
      )}

      {/* Dance progress & label badge */}
      {isDancing && currentDance ? (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -bottom-4 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap">
          <div className="px-3 py-1.5 rounded-full bg-white shadow-lg border border-gray-200 flex items-center gap-2">
            <motion.span animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 0.5, repeat: Infinity }}
              className="text-[14px]">{currentDance.emoji}</motion.span>
            <div className="flex flex-col">
              <span className="text-[9px] text-gray-600" style={{ fontWeight: 700 }}>{currentDance.label}</span>
              <div className="w-16 h-1 rounded-full bg-gray-100 overflow-hidden">
                <motion.div className="h-full rounded-full" style={{ background: currentDance.color, width: `${danceProgress * 100}%` }} />
              </div>
            </div>
          </div>
        </motion.div>
      ) : currentMoodData && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -bottom-2 right-4 z-10">
          <div className="px-2 py-1 rounded-full bg-white shadow-md border border-gray-100 flex items-center gap-1">
            <span className="text-[14px]">{currentMoodData.emoji}</span>
            <span className="text-[9px] text-gray-500" style={{ fontWeight: 600 }}>{currentMoodData.label}</span>
          </div>
        </motion.div>
      )}
    </div>
  );
}