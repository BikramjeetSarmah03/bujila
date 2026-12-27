import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Play,
    Pause,
    RotateCcw,
    ChevronRight,
    ChevronLeft,
    Hand,
    Sparkles,
    Pencil,
    Eraser,
    Undo2,
    Trash2,
    Check,
    X,
    Flame,
    Star,
    Lock,
    BookOpen,
    User,
    Home,
    Award,
    Volume2,
    VolumeX,
    MessageCircle,
    Send,
    Settings,
    Compass,
    CheckCircle2,
    AlertCircle,
    HelpCircle,
    Mic,
    MicOff,
    Radio,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// 1. THEME & REUSABLE JUICE HELPERS (mirrors theme.ts & juice/ folder)
// ---------------------------------------------------------------------------
const THEME = {
    outerBg: '#E9E4FA',
    bg: '#FFFFFF',
    card: '#F3F0FF',
    text: '#1E1650',
    muted: '#645A8E',
    primary: '#6C3BF5',
    primaryEdge: '#4721B8',
    primaryText: '#FFFFFF',
    yellow: '#FFC800',
    yellowEdge: '#CC9F00',
    coral: '#FF5D73',
    sky: '#3DD9FF',
    success: '#2FD46B',
    successEdge: '#1C9A48',
    danger: '#E11D48',
    dangerBg: '#FFE4E6',
    track: '#DCD5FA',
    whiteboard: '#FFFFFF',
};

const useSoundManager = () => {
    const [muted, setMuted] = useState(false);

    const playTone = useCallback(
        (type) => {
            if (muted || typeof window === 'undefined') return;
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                const ctx = new AudioCtx();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);

                const now = ctx.currentTime;
                if (type === 'tap') {
                    osc.frequency.setValueAtTime(520, now);
                    osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);
                    gain.gain.setValueAtTime(0.08, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
                    osc.start(now);
                    osc.stop(now + 0.07);
                } else if (type === 'correct') {
                    osc.frequency.setValueAtTime(523, now);
                    osc.frequency.setValueAtTime(659, now + 0.08);
                    osc.frequency.setValueAtTime(784, now + 0.16);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                    osc.start(now);
                    osc.stop(now + 0.3);
                } else if (type === 'wrong') {
                    osc.frequency.setValueAtTime(220, now);
                    osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                    osc.start(now);
                    osc.stop(now + 0.2);
                } else if (type === 'win') {
                    osc.frequency.setValueAtTime(523, now);
                    osc.frequency.setValueAtTime(659, now + 0.09);
                    osc.frequency.setValueAtTime(784, now + 0.18);
                    osc.frequency.setValueAtTime(1046, now + 0.27);
                    gain.gain.setValueAtTime(0.12, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
                    osc.start(now);
                    osc.stop(now + 0.45);
                }
            } catch {
                // Ignore audio context errors on restricted devices
            }
        },
        [muted]
    );

    return { muted, setMuted, playTone };
};

const ConfettiBurst = ({ active }) => {
    if (!active) return null;
    const pieces = Array.from({ length: 18 }, (_, i) => i);
    const colors = [THEME.primary, THEME.yellow, THEME.coral, THEME.sky, THEME.success];
    return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-40">
            {pieces.map((i) => (
                <span
                    key={i.toString()}
                    className="absolute top-0 w-2.5 h-2.5 rounded-sm"
                    style={{
                        left: `${(i * 19) % 95}%`,
                        backgroundColor: colors[i % colors.length],
                        animation: `confettiFall ${1.1 + (i % 5) * 0.18}s ease-in forwards`,
                        animationDelay: `${(i % 4) * 0.05}s`,
                    }}
                />
            ))}
        </div>
    );
};

const MascotGuru = ({ state = 'idle', speaking = false, size = 96 }) => {
    const isWaving = state === 'waving';
    const isCelebrating = state === 'celebrating';
    const isThinking = state === 'thinking';
    return (
        <div
            className={`relative flex items-center justify-center shrink-0 transition-transform duration-300 ${isCelebrating ? 'animate-bounce' : ''
                }`}
            style={{ width: size, height: size }}
        >
            <svg viewBox="0 0 120 120" className="w-full h-full">
                {/* Feet */}
                <path d="M44 102 L38 110 M44 102 L44 111 M44 102 L50 110" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
                <path d="M76 102 L70 110 M76 102 L76 111 M76 102 L82 110" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
                {/* Body */}
                <ellipse cx="60" cy="68" rx="34" ry="36" fill="#C98B4E" stroke="#4B2E1E" strokeWidth="4" />
                {/* Belly */}
                <ellipse cx="60" cy="80" rx="22" ry="20" fill="#FDE6C4" />
                {/* Wings */}
                <path
                    d={isWaving || isCelebrating ? 'M28 58 Q10 42 18 28 Q30 38 30 58' : 'M28 60 Q14 72 22 86 Q34 80 32 62'}
                    fill="#B6763A"
                    stroke="#4B2E1E"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                />
                <path
                    d={isCelebrating ? 'M92 58 Q110 42 102 28 Q90 38 90 58' : 'M92 60 Q106 72 98 86 Q86 80 88 62'}
                    fill="#B6763A"
                    stroke="#4B2E1E"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                />
                {/* Ear Tufts */}
                <path d="M36 38 L30 22 L46 32 Z" fill="#C98B4E" stroke="#4B2E1E" strokeWidth="3.5" strokeLinejoin="round" />
                <path d="M84 38 L90 22 L74 32 Z" fill="#C98B4E" stroke="#4B2E1E" strokeWidth="3.5" strokeLinejoin="round" />
                {/* Facial Discs */}
                <circle cx="46" cy="52" r="15" fill="#FDE6C4" />
                <circle cx="74" cy="52" r="15" fill="#FDE6C4" />
                {/* Eyes */}
                {isCelebrating ? (
                    <>
                        <path d="M39 52 Q46 44 53 52" fill="none" stroke="#4B2E1E" strokeWidth="3.5" strokeLinecap="round" />
                        <path d="M67 52 Q74 44 81 52" fill="none" stroke="#4B2E1E" strokeWidth="3.5" strokeLinecap="round" />
                    </>
                ) : (
                    <>
                        <circle cx="46" cy="52" r="10" fill="#FFFFFF" stroke="#4B2E1E" strokeWidth="2.5" />
                        <circle cx="74" cy="52" r="10" fill="#FFFFFF" stroke="#4B2E1E" strokeWidth="2.5" />
                        <circle cx={isThinking ? '48' : '46'} cy={isThinking ? '50' : '52'} r="5.5" fill="#3B2114" />
                        <circle cx={isThinking ? '76' : '74'} cy={isThinking ? '50' : '52'} r="5.5" fill="#3B2114" />
                        <circle cx="44" cy="49" r="2" fill="#FFFFFF" />
                        <circle cx="72" cy="49" r="2" fill="#FFFFFF" />
                    </>
                )}
                {/* Beak (lip-sync when speaking) */}
                {speaking ? (
                    <ellipse cx="60" cy="62" rx="5.5" ry="6.5" fill="#FFD25A" stroke="#4B2E1E" strokeWidth="2.5" />
                ) : (
                    <path d="M54 58 L66 58 L60 67 Z" fill="#FFD25A" stroke="#4B2E1E" strokeWidth="2.5" strokeLinejoin="round" />
                )}
                {/* Assamese Gamosa Scarf */}
                <path d="M30 70 Q60 80 90 70 L88 80 Q60 90 32 80 Z" fill="#FFFFFF" stroke="#4B2E1E" strokeWidth="2.5" />
                <path d="M38 74 H48 M72 74 H82" stroke="#DC2626" strokeWidth="3" strokeDasharray="3 2" />
                <path d="M68 78 L78 76 L80 96 L70 98 Z" fill="#FFFFFF" stroke="#4B2E1E" strokeWidth="2.5" />
                <path d="M71 84 H77 M72 90 H78" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="2 2" />
            </svg>
        </div>
    );
};

// ---------------------------------------------------------------------------
// 2. JSON-DRIVEN CONTENT: content/subjects/<subject>/<chapter>/<lesson>.json
// ---------------------------------------------------------------------------
const LESSON_DATA = {
    id: 'ep-clouds-01',
    title: 'How Clouds Form',
    subject: 'Science • The Water Cycle',
    xpReward: 50,
    steps: [
        {
            id: 'step-1',
            mascotState: 'waving',
            caption: 'Hello! Today Guru will show you how fluffy clouds are born in the sky.',
            narration: 'Hello! Today Guru will show you how fluffy clouds are born in the sky.',
            svgType: 'sun_water',
        },
        {
            id: 'step-2',
            mascotState: 'pointing',
            caption: 'First, the warm Sun heats up rivers, lakes, and ponds on Earth.',
            narration: 'First, the warm Sun heats up rivers, lakes, and ponds on Earth.',
            svgType: 'evaporation',
        },
        {
            id: 'step-3',
            mascotState: 'drawing',
            caption: 'Water turns into invisible gas called water vapour and floats upward!',
            narration: 'Water turns into invisible gas called water vapour and floats upward!',
            svgType: 'rising_vapour',
        },
        {
            id: 'step-4',
            mascotState: 'thinking',
            caption: 'High in the sky, the air is very cold. Vapour cools into tiny water droplets.',
            narration: 'High in the sky, the air is very cold. Vapour cools into tiny water droplets.',
            svgType: 'condensation',
        },
        {
            id: 'step-5',
            mascotState: 'celebrating',
            caption: 'Millions of tiny droplets huddle together—and voilà! A cloud is formed!',
            narration: 'Millions of tiny droplets huddle together, and voila! A cloud is formed!',
            svgType: 'cloud_formed',
        },
    ],
    raiseHandQuestions: [
        {
            id: 'q1',
            question: 'Why can’t we see water vapour rising?',
            answer: 'Because water vapour is a gas! Its tiny molecules are spread far apart and completely invisible until they cool down into droplets.',
        },
        {
            id: 'q2',
            question: 'Do clouds float because they are light?',
            answer: 'Actually, a cloud weighs as much as 100 elephants! It floats because the tiny droplets are spread out and pushed up by warm air currents.',
        },
        {
            id: 'q3',
            question: 'What happens when the droplets get too heavy?',
            answer: 'When too many droplets stick together, gravity pulls them down to Earth as rain!',
        },
    ],
    teachPip: {
        question: 'Wait... if water goes up as gas, how does it turn back into a fluffy white cloud?',
        options: [
            {
                id: 'a',
                label: 'Cold air high up cools the gas into tiny droplets that stick together.',
                isGood: true,
                feedback: 'Ohhh! Condensation! That makes total sense now. Thanks teacher!',
            },
            {
                id: 'b',
                label: 'Clouds are actually made of cotton candy from airplanes.',
                isGood: false,
                feedback: 'Haha, I wish! But airplanes just fly through clouds made of water droplets.',
            },
        ],
    },
    quiz: [
        {
            id: 'qz-1',
            question: 'What heats the water in rivers and lakes to start cloud formation?',
            options: ['The Moon', 'The Sun', 'The Wind', 'Trees'],
            correctIndex: 1,
            explanation: 'The Sun’s heat warms water on Earth, giving it energy to turn into water vapour (evaporation).',
        },
        {
            id: 'qz-2',
            question: 'What is it called when water vapour cools down to form tiny droplets?',
            options: ['Condensation', 'Melting', 'Freezing', 'Evaporation'],
            correctIndex: 0,
            explanation: 'Condensation is when invisible gas cools down high in the sky and turns back into tiny liquid droplets.',
        },
    ],
};

// Maths > Fractions > Sharing a pitha
const PITHA_LESSON = {
    id: 'ep-pitha-01',
    title: 'Sharing a Pitha',
    subject: 'Maths • Fractions',
    xpReward: 60,
    steps: [
        {
            id: 'p-1',
            mascotState: 'waving',
            caption: 'Happy Bihu! Guru baked a round til pitha. Let’s learn fractions by sharing it fairly!',
            narration: 'Happy Bihu! Guru baked a round til pitha. Let us learn fractions by sharing it fairly!',
            svgType: 'pitha_whole',
        },
        {
            id: 'p-2',
            mascotState: 'pointing',
            caption: 'One whole pitha is written as 1. Tap the pitha on the board to cut it into 2 equal halves!',
            narration: 'One whole pitha is written as one. Tap the pitha to cut it into two equal halves!',
            svgType: 'pitha_half',
        },
        {
            id: 'p-3',
            mascotState: 'drawing',
            caption: 'Each piece is 1 out of 2 equal parts—that is one half, written as 1/2!',
            narration: 'Each piece is one out of two equal parts. That is one half!',
            svgType: 'pitha_half',
        },
        {
            id: 'p-4',
            mascotState: 'thinking',
            caption: 'Two more friends arrived! Let’s cut it into 4 equal pieces (quarters). Each is 1/4.',
            narration: 'Two more friends arrived! Cut it into four equal pieces. Each is one quarter!',
            svgType: 'pitha_quarter',
        },
        {
            id: 'p-5',
            mascotState: 'celebrating',
            caption: 'Four equal 1/4 slices make 1 whole pitha again! Sharing with fractions is fair and tasty!',
            narration: 'Four equal quarter slices make one whole pitha again!',
            svgType: 'pitha_quarter',
        },
    ],
    raiseHandQuestions: [
        {
            id: 'pq1',
            question: 'What does the bottom number in 1/4 mean?',
            answer: 'The bottom number (denominator) tells you how many equal slices the whole pitha was cut into!',
        },
        {
            id: 'pq2',
            question: 'Is 1/2 bigger than 1/4?',
            answer: 'Yes! When you share a pitha with 2 people, each slice (1/2) is bigger than when you share with 4 people (1/4).',
        },
        {
            id: 'pq3',
            question: 'Do the slices have to be the same size?',
            answer: 'Yes! In fractions, every part must be completely equal so everyone gets a fair share.',
        },
    ],
    teachPip: {
        question: 'Wait... if 4 is bigger than 2, why is 1/4 of a pitha smaller than 1/2?',
        options: [
            {
                id: 'a',
                label: 'Because you are cutting the same pitha into more pieces, so each piece gets smaller!',
                isGood: true,
                feedback: 'Aha! More people sharing means smaller slices. Now I get it!',
            },
            {
                id: 'b',
                label: 'Because 1/4 is always a bigger number than 1/2.',
                isGood: false,
                feedback: 'Hmm, try picturing cutting a cake for 4 friends instead of 2!',
            },
        ],
    },
    quiz: [
        {
            id: 'pqz-1',
            question: 'If you cut 1 pitha into 4 equal slices and eat 1 slice, what fraction did you eat?',
            options: ['1/2', '1/4', '4/1', '1/3'],
            correctIndex: 1,
            explanation: 'You took 1 slice out of 4 equal slices, which is written as 1/4 (one quarter).',
        },
        {
            id: 'pqz-2',
            question: 'Which slice is bigger: 1/2 of a pitha or 1/4 of the same pitha?',
            options: ['1/4', 'They are the same', '1/2', 'Cannot tell'],
            correctIndex: 2,
            explanation: 'Cutting into 2 equal pieces gives bigger slices than cutting the same pitha into 4 pieces.',
        },
    ],
};

// History > The Ahoms > Lachit and Saraighat
const LACHIT_LESSON = {
    id: 'ep-lachit-01',
    title: 'Lachit and Saraighat',
    subject: 'History • The Ahoms',
    xpReward: 70,
    steps: [
        {
            id: 'h-1',
            mascotState: 'waving',
            caption: 'Let’s travel back to 1671 along the mighty Brahmaputra river near Guwahati!',
            narration: 'Let us travel back to 1671 along the mighty Brahmaputra river near Guwahati!',
            svgType: 'map_route',
        },
        {
            id: 'h-2',
            mascotState: 'pointing',
            caption: 'General Lachit Borphukan led the Ahom navy to defend their homeland at Saraighat.',
            narration: 'General Lachit Borphukan led the Ahom navy to defend their homeland at Saraighat.',
            svgType: 'map_route',
        },
        {
            id: 'h-3',
            mascotState: 'drawing',
            caption: 'Tap the river map to sail the swift Ahom boats past the narrow hills of Saraighat!',
            narration: 'Tap the river map to sail the swift Ahom boats past the narrow hills of Saraighat!',
            svgType: 'map_boats',
        },
        {
            id: 'h-4',
            mascotState: 'thinking',
            caption: 'The Ahoms used clever strategy and knew every twist and turn of the Brahmaputra.',
            narration: 'The Ahoms used clever strategy and knew every twist and turn of the Brahmaputra.',
            svgType: 'map_boats',
        },
        {
            id: 'h-5',
            mascotState: 'celebrating',
            caption: 'Even while ill, Lachit inspired his soldiers to victory in the Battle of Saraighat (1671)!',
            narration: 'Even while ill, Lachit inspired his soldiers to victory in the Battle of Saraighat!',
            svgType: 'map_victory',
        },
    ],
    raiseHandQuestions: [
        {
            id: 'hq1',
            question: 'Why was Saraighat a smart place to defend?',
            answer: 'The Brahmaputra river is narrow there with hills on both sides, making it easier for smaller, faster Ahom boats to maneuver.',
        },
        {
            id: 'hq2',
            question: 'When did the Battle of Saraighat take place?',
            answer: 'It took place in 1671 on the Brahmaputra river near present-day Guwahati, Assam.',
        },
        {
            id: 'hq3',
            question: 'Who led the Ahom forces?',
            answer: 'General Lachit Borphukan commanded the Ahom army and navy during the battle.',
        },
    ],
    teachPip: {
        question: 'Wait... why did the Ahom boats do so well on the river at Saraighat?',
        options: [
            {
                id: 'a',
                label: 'They were smaller, faster, and knew the narrow river well.',
                isGood: true,
                feedback: 'Smart thinking! Knowing your homeland helps a lot!',
            },
            {
                id: 'b',
                label: 'They used giant metal submarines under the river.',
                isGood: false,
                feedback: 'Haha, no submarines in 1671! They used wooden war boats.',
            },
        ],
    },
    quiz: [
        {
            id: 'hqz-1',
            question: 'In which year did the Battle of Saraighat take place?',
            options: ['1671', '1947', '1228', '1857'],
            correctIndex: 0,
            explanation: 'The Battle of Saraighat was fought in 1671 on the Brahmaputra river.',
        },
        {
            id: 'hqz-2',
            question: 'On which river was the Battle of Saraighat fought?',
            options: ['Ganga', 'Brahmaputra', 'Yamuna', 'Narmada'],
            correctIndex: 1,
            explanation: 'The battle took place on the mighty Brahmaputra river near Guwahati.',
        },
    ],
};

// Complete Subject -> Chapter -> Lesson Tree
const SUBJECTS_DATA = [
    {
        id: 'science',
        title: 'Science',
        color: THEME.sky,
        edge: '#0284C7',
        progress: 0.35,
        chapters: [
            {
                id: 'water-cycle',
                title: 'The Water Cycle',
                lessons: [
                    { id: 'ep-clouds-01', title: 'How clouds form', xp: 50, unlocked: true, completed: false, active: true, stars: 3, data: LESSON_DATA },
                    { id: 'ep-rain-02', title: 'Why it rains', xp: 50, unlocked: false, completed: false, stars: 0 },
                    { id: 'ep-rivers-03', title: 'Where rivers go', xp: 60, unlocked: false, completed: false, stars: 0 },
                ],
            },
        ],
    },
    {
        id: 'maths',
        title: 'Maths',
        color: THEME.yellow,
        edge: THEME.yellowEdge,
        progress: 0.33,
        chapters: [
            {
                id: 'fractions',
                title: 'Fractions',
                lessons: [
                    { id: 'ep-pitha-01', title: 'Sharing a pitha', xp: 60, unlocked: true, completed: false, active: true, stars: 2, data: PITHA_LESSON },
                    { id: 'ep-equal-02', title: 'Equal fractions', xp: 60, unlocked: false, completed: false, stars: 0 },
                    { id: 'ep-add-03', title: 'Adding fractions', xp: 70, unlocked: false, completed: false, stars: 0 },
                ],
            },
        ],
    },
    {
        id: 'history',
        title: 'History',
        color: THEME.coral,
        edge: '#D93B52',
        progress: 0.33,
        chapters: [
            {
                id: 'the-ahoms',
                title: 'The Ahoms',
                lessons: [
                    { id: 'ep-suka-01', title: "Sukaphaa's journey", xp: 60, unlocked: false, completed: false, stars: 0 },
                    { id: 'ep-life-02', title: 'Life in the Ahom kingdom', xp: 60, unlocked: false, completed: false, stars: 0 },
                    { id: 'ep-lachit-01', title: 'Lachit and Saraighat', xp: 70, unlocked: true, completed: false, active: true, stars: 0, data: LACHIT_LESSON },
                ],
            },
        ],
    },
];

// ---------------------------------------------------------------------------
// 3. MASCOT COMPONENT (SVG Vector Guru + State Animations + Lip-Sync)
// ---------------------------------------------------------------------------
// 4. WHITEBOARD ANIMATED SVG STROKES (Interactive Touch Moments!)
// ---------------------------------------------------------------------------
const WhiteboardDiagram = ({ svgType }) => {
    const [touchCount, setTouchCount] = useState(0);

    // Interactive Pitha (Fractions)
    if (svgType?.startsWith('pitha')) {
        const slices = svgType === 'pitha_whole' && touchCount === 0 ? 1 : svgType === 'pitha_half' || touchCount === 1 ? 2 : 4;
        return (
            <button
                type="button"
                onClick={() => setTouchCount((c) => (c + 1) % 3)}
                className="w-full h-44 flex flex-col items-center justify-center rounded-[22px] border-2 relative overflow-hidden p-3 cursor-pointer"
                style={{ backgroundColor: THEME.whiteboard, borderColor: THEME.track }}
            >
                <svg viewBox="0 0 260 130" className="w-full h-full">
                    <circle cx="130" cy="60" r="46" fill="#FDE68A" stroke="#B45309" strokeWidth="4" />
                    {/* Sesame (Til) dots */}
                    <circle cx="112" cy="48" r="2.5" fill="#78350F" />
                    <circle cx="148" cy="48" r="2.5" fill="#78350F" />
                    <circle cx="115" cy="72" r="2.5" fill="#78350F" />
                    <circle cx="145" cy="72" r="2.5" fill="#78350F" />
                    {/* Cut lines */}
                    {slices >= 2 && (
                        <line x1="130" y1="12" x2="130" y2="108" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="6 3" />
                    )}
                    {slices === 4 && (
                        <line x1="82" y1="60" x2="178" y2="60" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="6 3" />
                    )}
                    <text x="130" y="124" textAnchor="middle" fill={THEME.primary} fontSize="11" fontWeight="800">
                        {slices === 1 && '1 Whole Pitha (Tap to cut!)'}
                        {slices === 2 && '2 Halves — 1/2 each (Tap to cut again!)'}
                        {slices === 4 && '4 Quarters — 1/4 each!'}
                    </text>
                </svg>
            </button>
        );
    }

    // Interactive Brahmaputra Map (History)
    if (svgType?.startsWith('map')) {
        const boatOffset = (touchCount % 3) * 34;
        return (
            <button
                type="button"
                onClick={() => setTouchCount((c) => c + 1)}
                className="w-full h-44 flex flex-col items-center justify-center rounded-[22px] border-2 relative overflow-hidden p-3 cursor-pointer"
                style={{ backgroundColor: THEME.whiteboard, borderColor: THEME.track }}
            >
                <svg viewBox="0 0 300 140" className="w-full h-full">
                    {/* Hills */}
                    <path d="M10 38 Q50 10 95 36 Q130 14 165 36" fill="#BBF7D0" stroke="#15803D" strokeWidth="2.5" />
                    <path d="M160 112 Q210 85 265 112" fill="#BBF7D0" stroke="#15803D" strokeWidth="2.5" />
                    {/* Brahmaputra river route */}
                    <path
                        d="M15 72 Q90 48 155 72 T285 68"
                        fill="none"
                        stroke={THEME.sky}
                        strokeWidth="22"
                        strokeLinecap="round"
                    />
                    <path
                        d="M15 72 Q90 48 155 72 T285 68"
                        fill="none"
                        stroke="#0284C7"
                        strokeWidth="2.5"
                        strokeDasharray="6 6"
                    />
                    {/* Moving Ahom Boat */}
                    <g style={{ transform: `translate(${60 + boatOffset}px, 56px)`, transition: 'transform 0.45s cubic-bezier(.34,1.56,.64,1)' }}>
                        <path d="M0 14 Q16 24 34 14 L28 22 H6 Z" fill="#92400E" stroke="#451A03" strokeWidth="2" />
                        <path d="M16 14 V2 L26 9 Z" fill={THEME.coral} stroke="#991B1B" strokeWidth="1.5" />
                    </g>
                    <text x="150" y="132" textAnchor="middle" fill={THEME.primary} fontSize="11" fontWeight="800">
                        Tap river to sail the Ahom boat! (Saraighat, 1671)
                    </text>
                </svg>
            </button>
        );
    }

    // Default: Water Cycle Diagram (Science)
    return (
        <button
            type="button"
            onClick={() => setTouchCount((c) => c + 1)}
            className="w-full h-44 flex items-center justify-center rounded-[22px] border-2 relative overflow-hidden p-3 cursor-pointer"
            style={{ backgroundColor: THEME.whiteboard, borderColor: THEME.track }}
        >
            <svg viewBox="0 0 300 150" className="w-full h-full">
                {/* Water body always drawn softly */}
                <path
                    d="M20 128 Q50 120 80 128 T140 128 T200 128 T280 128"
                    fill="none"
                    stroke={THEME.sky}
                    strokeWidth="5"
                    strokeLinecap="round"
                />
                <path
                    d="M35 138 Q65 132 95 138 T155 138 T215 138 T265 138"
                    fill="none"
                    stroke="#9CEBFF"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                />

                {/* Sun */}
                {(svgType === 'sun_water' || svgType === 'evaporation' || svgType === 'rising_vapour' || svgType === 'condensation' || svgType === 'cloud_formed') && (
                    <g className="animate-pulse">
                        <circle cx="52" cy="36" r="18" fill={THEME.yellow} stroke="#D9A300" strokeWidth="3" />
                        <path d="M52 10 V14 M52 58 V62 M26 36 H30 M74 36 H78 M34 18 L37 21 M67 51 L70 54" stroke="#EAB308" strokeWidth="3" strokeLinecap="round" />
                    </g>
                )}

                {/* Rising Vapour Arrows */}
                {(svgType === 'evaporation' || svgType === 'rising_vapour' || svgType === 'condensation' || svgType === 'cloud_formed' || touchCount > 0) && (
                    <g fill="none" stroke="#0EA5E9" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 4">
                        <path d="M95 115 Q85 95 95 75 Q105 55 95 45" />
                        <path d="M135 115 Q125 95 135 75 Q145 55 135 45" />
                        <path d="M175 115 Q165 95 175 75 Q185 55 175 45" />
                    </g>
                )}

                {/* Cooling droplets / Tap rain */}
                {(svgType === 'condensation' || svgType === 'cloud_formed' || touchCount % 2 === 1) && (
                    <g fill="#38BDF8">
                        <circle cx="155" cy="40" r="4" />
                        <circle cx="172" cy="32" r="3.5" />
                        <circle cx="190" cy="44" r="4" />
                        <circle cx="212" cy="36" r="3.5" />
                    </g>
                )}

                {/* Formed Fluffy Cloud */}
                {svgType === 'cloud_formed' && (
                    <path
                        d="M145 60 C130 60 128 40 144 37 C148 22 170 20 180 30 C192 18 218 22 222 38 C238 40 238 60 220 60 Z"
                        fill="#E0F7FF"
                        stroke="#0284C7"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                    />
                )}

                {/* Labels on whiteboard */}
                <text x="150" y="146" textAnchor="middle" fill={THEME.muted} fontSize="9" fontWeight="700">
                    {touchCount > 0 ? 'Great tap! Drops are rising!' : 'Tap board to animate drops!'}
                </text>
            </svg>
        </button>
    );
};

// ---------------------------------------------------------------------------
// 5. "DRAW IT" FINGER CANVAS COMPONENT
// ---------------------------------------------------------------------------
const DrawCanvas = ({ onClose }) => {
    const canvasRef = useRef(null);
    const [drawing, setDrawing] = useState(false);
    const [history, setHistory] = useState([]);

    const getPos = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const startDraw = (e) => {
        const ctx = canvasRef.current.getContext('2d');
        const { x, y } = getPos(e);
        setHistory((prev) => [...prev, canvasRef.current.toDataURL()]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#0284C7';
        setDrawing(true);
    };

    const moveDraw = (e) => {
        if (!drawing) return;
        const ctx = canvasRef.current.getContext('2d');
        const { x, y } = getPos(e);
        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const endDraw = () => setDrawing(false);

    const handleUndo = () => {
        if (history.length === 0) return;
        const last = history[history.length - 1];
        setHistory((prev) => prev.slice(0, -1));
        const img = new Image();
        img.src = last;
        img.onload = () => {
            const ctx = canvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            ctx.drawImage(img, 0, 0);
        };
    };

    const handleClear = () => {
        const ctx = canvasRef.current.getContext('2d');
        setHistory([]);
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    };

    return (
        <div className="bg-[#FDFCF7] rounded-2xl border-2 border-[#E2E8F0] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1E293B] flex items-center gap-1">
                    <Pencil size={14} className="text-[#0284C7]" /> Draw a fluffy cloud!
                </span>
                <div className="flex items-center gap-1.5">
                    <button onClick={handleUndo} className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300" title="Undo">
                        <Undo2 size={14} />
                    </button>
                    <button onClick={handleClear} className="p-1.5 rounded-lg bg-red-100 text-red-600 hover:bg-red-200" title="Clear">
                        <Trash2 size={14} />
                    </button>
                    <button onClick={onClose} className="p-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold px-2.5">
                        Done
                    </button>
                </div>
            </div>
            <canvas
                ref={canvasRef}
                width={300}
                height={160}
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={moveDraw}
                onTouchEnd={endDraw}
                className="w-full h-40 bg-white rounded-xl border border-dashed border-slate-300 cursor-crosshair touch-none"
            />
        </div>
    );
};

// ---------------------------------------------------------------------------
// 5B. INTERACTIVE VOICE AGENT COMPONENT (Modular AgentTab)
// ---------------------------------------------------------------------------
const AGENT_LANGS = [
    { id: 'English', code: 'en-IN', greeting: 'Hi! Tap the mic or type any topic—I will teach you step by step!' },
    { id: 'Assamese', code: 'as-IN', greeting: 'Nomoskar! Jikono bixoy hudha, Guru-e tomalokor logot bujai dibo!' },
    { id: 'Hindi', code: 'hi-IN', greeting: 'Namaste! Koi bhi sawaal poocho, main aasaani se samjhaunga!' },
    { id: 'Japanese', code: 'ja-JP', greeting: 'Konnichiwa! Ask me anything in English or Japanese—let’s learn!' },
];

const AGENT_TOPICS = [
    'How do rainbows form?',
    'Teach me Konnichiwa',
    'What is gravity?',
    'Explain 1/2 + 1/4',
];

const getAgentReply = (prompt, lang) => {
    const q = prompt.toLowerCase();
    if (q.includes('rainbow')) {
        return lang === 'Assamese'
            ? 'Rodar pohort 7-ta rong thake! Borokhor topalor majere pohar goi bhanga khale ramdhenu hoi. (Sunlight splits through raindrops into 7 colors!)'
            : lang === 'Hindi'
                ? 'Sooraj ki roshni mein 7 rang hote hain! Baarish ki boondon se guzarne par yeh rang alag hokar indradhanush banate hain.'
                : 'Sunlight holds 7 hidden colors! When sunlight passes through raindrops, the drops act like tiny prisms and split it into a rainbow: Violet, Indigo, Blue, Green, Yellow, Orange, and Red.';
    }
    if (q.includes('konnichiwa') || q.includes('japanese')) {
        return 'In Japanese, こんにちは (Konnichiwa) means "Hello / Good afternoon"! Try saying: Kon-ni-chi-wa. Want to practice "Thank you" (Arigatou) next?';
    }
    if (q.includes('gravity')) {
        return lang === 'Hindi'
            ? 'Gravity woh taakat hai jo har cheez ko dharti ki taraf kheenchti hai! Isiliye jab hum uchhalte hain toh wapas zameen par aate hain.'
            : 'Gravity is an invisible pulling force! Earth pulls everything with mass toward its center—that’s why apples fall down and we stay safely on the ground instead of floating away.';
    }
    if (q.includes('1/2') || q.includes('1/4') || q.includes('fraction')) {
        return 'Great Maths question! Imagine a pitha cut into 4 equal slices. Half a pitha (1/2) is the same as 2 slices (2/4). Add 1 more slice (1/4) and you get 3 slices—that’s 3/4!';
    }
    return `Awesome question about "${prompt}"! Step 1: Start with the big picture. Step 2: Break it into one simple real-life example. Step 3: Try explaining it back to me in your own words! What part would you like to zoom into?`;
};

const AgentTab = ({ selectedLang, onLangChange, playTone, muted }) => {
    const [agentState, setAgentState] = useState('idle'); // idle | listening | thinking | speaking
    const [input, setInput] = useState('');
    const activeLangObj = AGENT_LANGS.find((l) => l.id === selectedLang) || AGENT_LANGS[0];
    const [messages, setMessages] = useState([
        { id: 'welcome', role: 'guru', text: activeLangObj.greeting },
    ]);
    const listEndRef = useRef(null);
    const recognitionRef = useRef(null);

    useEffect(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, agentState]);

    const speakReply = useCallback(
        (text, langCode) => {
            if (muted || typeof window === 'undefined' || !window.speechSynthesis) {
                setAgentState('speaking');
                setTimeout(() => setAgentState('idle'), 2600);
                return;
            }
            try {
                window.speechSynthesis.cancel();
                const utter = new SpeechSynthesisUtterance(text);
                utter.lang = langCode;
                utter.rate = 0.98;
                utter.onstart = () => setAgentState('speaking');
                utter.onend = () => setAgentState('idle');
                utter.onerror = () => setAgentState('idle');
                window.speechSynthesis.speak(utter);
            } catch {
                setAgentState('idle');
            }
        },
        [muted]
    );

    const handleAsk = useCallback(
        (promptText) => {
            const clean = promptText.trim();
            if (!clean) return;
            playTone('tap');
            setInput('');
            setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
            setAgentState('thinking');

            setTimeout(() => {
                const reply = getAgentReply(clean, selectedLang);
                setMessages((prev) => [...prev, { id: `g-${Date.now()}`, role: 'guru', text: reply }]);
                playTone('correct');
                speakReply(reply, activeLangObj.code);
            }, 650);
        },
        [selectedLang, activeLangObj.code, playTone, speakReply]
    );

    const toggleVoiceMic = () => {
        playTone('tap');
        if (agentState === 'listening') {
            try {
                recognitionRef.current?.stop();
            } catch {
                // ignore
            }
            setAgentState('idle');
            return;
        }
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
        if (!SpeechRec) {
            // Graceful fallback when browser doesn't support SpeechRecognition
            setAgentState('listening');
            setTimeout(() => {
                handleAsk('How do rainbows form?');
            }, 1400);
            return;
        }
        try {
            const rec = new SpeechRec();
            rec.lang = activeLangObj.code;
            rec.interimResults = false;
            rec.onstart = () => setAgentState('listening');
            rec.onresult = (e) => {
                const transcript = e.results?.[0]?.[0]?.transcript;
                if (transcript) handleAsk(transcript);
                else setAgentState('idle');
            };
            rec.onerror = () => setAgentState('idle');
            rec.onend = () => {
                setAgentState((s) => (s === 'listening' ? 'idle' : s));
            };
            recognitionRef.current = rec;
            rec.start();
        } catch {
            setAgentState('idle');
        }
    };

    const mascotState =
        agentState === 'listening'
            ? 'waving'
            : agentState === 'thinking'
                ? 'thinking'
                : agentState === 'speaking'
                    ? 'celebrating'
                    : 'idle';

    return (
        <div className="flex-1 flex flex-col gap-3 h-full min-h-0">
            {/* Language Selector Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
                {AGENT_LANGS.map((lang) => {
                    const active = selectedLang === lang.id;
                    return (
                        <button
                            key={lang.id}
                            onClick={() => {
                                playTone('tap');
                                onLangChange(lang.id);
                                setMessages((prev) => [
                                    ...prev,
                                    { id: `l-${Date.now()}`, role: 'guru', text: lang.greeting },
                                ]);
                            }}
                            className="px-3 py-1.5 rounded-full text-[11px] font-extrabold border-2 shrink-0 transition-all"
                            style={{
                                backgroundColor: active ? THEME.primary : THEME.card,
                                borderColor: active ? THEME.primaryEdge : THEME.track,
                                color: active ? THEME.primaryText : THEME.text,
                            }}
                        >
                            {lang.id}
                        </button>
                    );
                })}
            </div>

            {/* Live Voice Agent Header Card */}
            <div
                className="rounded-[24px] p-3 border-2 flex items-center gap-3 shrink-0"
                style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
            >
                <MascotGuru state={mascotState} speaking={agentState === 'speaking'} size={66} />
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                        <span
                            className={`w-2 h-2 rounded-full ${agentState === 'idle' ? '' : 'animate-pulse'}`}
                            style={{
                                backgroundColor:
                                    agentState === 'listening'
                                        ? THEME.coral
                                        : agentState === 'speaking'
                                            ? THEME.success
                                            : agentState === 'thinking'
                                                ? THEME.yellow
                                                : THEME.muted,
                            }}
                        />
                        <span className="font-chalk text-base font-extrabold" style={{ color: THEME.text }}>
                            Guru Voice Agent
                        </span>
                    </div>
                    <p className="text-[11px] font-bold" style={{ color: THEME.muted }}>
                        {agentState === 'listening' && 'Listening... speak your question!'}
                        {agentState === 'thinking' && 'Thinking of the best example...'}
                        {agentState === 'speaking' && `Speaking in ${selectedLang}...`}
                        {agentState === 'idle' && `Ready to teach in ${selectedLang}`}
                    </p>
                    {/* Animated Waveform Bars */}
                    <div className="flex items-end gap-1 h-4 mt-1.5">
                        {[1, 2, 3, 4, 5, 6, 7].map((bar) => (
                            <span
                                key={bar}
                                className={`w-1.5 rounded-full transition-all duration-200 ${agentState === 'speaking' || agentState === 'listening' ? 'animate-pulse' : ''
                                    }`}
                                style={{
                                    height:
                                        agentState === 'speaking' || agentState === 'listening'
                                            ? `${6 + ((bar * 7) % 11)}px`
                                            : '4px',
                                    backgroundColor:
                                        agentState === 'listening'
                                            ? THEME.coral
                                            : agentState === 'speaking'
                                                ? THEME.primary
                                                : THEME.track,
                                }}
                            />
                        ))}
                    </div>
                </div>
                <button
                    onClick={toggleVoiceMic}
                    className="chunky-btn w-12 h-12 rounded-[18px] flex items-center justify-center shrink-0"
                    style={{
                        backgroundColor: agentState === 'listening' ? THEME.coral : THEME.primary,
                        borderBottomColor: agentState === 'listening' ? '#D93B52' : THEME.primaryEdge,
                        color: '#FFFFFF',
                    }}
                    title="Tap to talk with Guru"
                >
                    {agentState === 'listening' ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
            </div>

            {/* Quick Topic Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
                {AGENT_TOPICS.map((topic) => (
                    <button
                        key={topic}
                        onClick={() => handleAsk(topic)}
                        className="px-2.5 py-1 rounded-full text-[10px] font-extrabold border-2 shrink-0"
                        style={{ backgroundColor: THEME.bg, borderColor: THEME.track, color: THEME.primary }}
                    >
                        {topic}
                    </button>
                ))}
            </div>

            {/* Chat Transcript */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0">
                {messages.map((msg) => (
                    <div
                        key={msg.id}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className="max-w-[85%] px-3.5 py-2.5 rounded-[18px] text-xs font-bold leading-relaxed border-2"
                            style={{
                                backgroundColor: msg.role === 'user' ? THEME.primary : THEME.card,
                                borderColor: msg.role === 'user' ? THEME.primaryEdge : THEME.track,
                                color: msg.role === 'user' ? THEME.primaryText : THEME.text,
                            }}
                        >
                            {msg.text}
                        </div>
                    </div>
                ))}
                <div ref={listEndRef} />
            </div>

            {/* Text Input Bar */}
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    handleAsk(input);
                }}
                className="flex items-center gap-2 pt-1 shrink-0"
            >
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Ask Guru in ${selectedLang}...`}
                    className="flex-1 px-3.5 py-2.5 rounded-[18px] border-2 text-xs font-bold outline-none"
                    style={{
                        backgroundColor: THEME.card,
                        borderColor: THEME.track,
                        color: THEME.text,
                    }}
                />
                <button
                    type="submit"
                    className="chunky-btn w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0"
                    style={{
                        backgroundColor: THEME.primary,
                        borderBottomColor: THEME.primaryEdge,
                        color: THEME.primaryText,
                    }}
                >
                    <Send size={16} />
                </button>
            </form>
        </div>
    );
};

// ---------------------------------------------------------------------------
// 5C. BOTTOM NAVIGATION COMPONENT (Modular BottomNav)
// ---------------------------------------------------------------------------
const BottomNav = ({ screen, onNavigate }) => {
    const tabs = [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'lesson', label: 'Lesson', icon: BookOpen },
        { id: 'agent', label: 'Agent', icon: Radio },
        { id: 'profile', label: 'Profile', icon: User },
    ];
    return (
        <div
            className="px-4 py-2.5 border-t-2 flex items-center justify-around shrink-0"
            style={{ backgroundColor: THEME.bg, borderColor: THEME.track }}
        >
            {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = screen === tab.id;
                return (
                    <button
                        key={tab.id}
                        onClick={() => onNavigate(tab.id)}
                        className="flex flex-col items-center gap-0.5 text-[10px] font-extrabold px-2 py-0.5"
                        style={{ color: active ? THEME.primary : THEME.muted }}
                    >
                        <Icon size={20} />
                        {tab.label}
                    </button>
                );
            })}
        </div>
    );
};

// ---------------------------------------------------------------------------
// 6. MAIN APPLICATION (Mobile Frame + All 7 Screens)
// ---------------------------------------------------------------------------
export default function App() {
    // Navigation Screen State
    const [screen, setScreen] = useState('splash'); // splash, onboarding, home, chapters, lessonPath, lessonIntro, lesson, quiz, profile
    const [selectedSubject, setSelectedSubject] = useState(SUBJECTS_DATA[0]);
    const [selectedChapter, setSelectedChapter] = useState(SUBJECTS_DATA[0].chapters[0]);
    const [activeLesson, setActiveLesson] = useState(LESSON_DATA);
    const [xp, setXp] = useState(120);
    const [streak, setStreak] = useState(4);
    const [selectedLang, setSelectedLang] = useState('English');
    const [selectedClass, setSelectedClass] = useState('Class 5');
    const [dailyGoal, setDailyGoal] = useState('10 min');

    // Juice State
    const { muted, setMuted, playTone } = useSoundManager();
    const [combo, setCombo] = useState(0);
    const [floatingXp, setFloatingXp] = useState(null);
    const [showConfetti, setShowConfetti] = useState(false);
    const [wrongShake, setWrongShake] = useState(false);
    const [mascotLine, setMascotLine] = useState('');
    const [chestOpened, setChestOpened] = useState(false);
    const [starsShown, setStarsShown] = useState(0);

    // Lesson Player State
    const [stepIndex, setStepIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [speechEnabled, setSpeechEnabled] = useState(true);
    const [speed, setSpeed] = useState(1);
    const [showRaiseHand, setShowRaiseHand] = useState(false);
    const [activeQA, setActiveQA] = useState(null);
    const [showTeachPip, setShowTeachPip] = useState(false);
    const [pipFeedback, setPipFeedback] = useState(null);
    const [showDrawMode, setShowDrawMode] = useState(false);

    // Quiz State
    const [quizIndex, setQuizIndex] = useState(0);
    const [selectedOption, setSelectedOption] = useState(null);
    const [quizScore, setQuizScore] = useState(0);
    const [quizFinished, setQuizFinished] = useState(false);

    const currentStep = activeLesson.steps[stepIndex] || activeLesson.steps[0];

    // Speak Narration via Web Speech API (mocks expo-speech in browser preview)
    const speakText = useCallback(
        (text) => {
            if (!speechEnabled || typeof window === 'undefined' || !window.speechSynthesis) {
                setIsPlaying(true);
                setTimeout(() => setIsPlaying(false), 2600 / speed);
                return;
            }
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.rate = speed;
            utter.onstart = () => setIsPlaying(true);
            utter.onend = () => setIsPlaying(false);
            utter.onerror = () => setIsPlaying(false);
            window.speechSynthesis.speak(utter);
        },
        [speechEnabled, speed]
    );

    const stopSpeech = () => {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        setIsPlaying(false);
    };

    useEffect(() => {
        if (screen === 'lesson' && !showRaiseHand && !showTeachPip && !showDrawMode) {
            speakText(currentStep.narration);
        }
        return () => stopSpeech();
    }, [stepIndex, screen, showRaiseHand, showTeachPip, showDrawMode, speakText, currentStep.narration]);

    const handleNextStep = () => {
        if (stepIndex < activeLesson.steps.length - 1) {
            setStepIndex((i) => i + 1);
        } else {
            stopSpeech();
            setScreen('quiz');
            setQuizIndex(0);
            setQuizScore(0);
            setQuizFinished(false);
            setSelectedOption(null);
        }
    };

    const handleAnswerQuiz = (idx) => {
        if (selectedOption !== null) return;
        setSelectedOption(idx);
        const isCorrect = idx === activeLesson.quiz[quizIndex].correctIndex;
        if (isCorrect) {
            playTone('correct');
            setQuizScore((s) => s + 1);
            setCombo((c) => c + 1);
            setXp((prev) => prev + 10);
            setFloatingXp('+10 XP');
            setMascotLine(combo >= 1 ? 'On fire! Awesome!' : 'Woohoo! Nailed it!');
            setShowConfetti(true);
            setTimeout(() => setFloatingXp(null), 900);
            setTimeout(() => setShowConfetti(false), 1800);
        } else {
            playTone('wrong');
            setCombo(0);
            setWrongShake(true);
            setMascotLine('So close! Check why below.');
            setTimeout(() => setWrongShake(false), 450);
        }
    };

    const handleNextQuiz = () => {
        playTone('tap');
        setMascotLine('');
        if (quizIndex < activeLesson.quiz.length - 1) {
            setQuizIndex((i) => i + 1);
            setSelectedOption(null);
        } else {
            setQuizFinished(true);
            playTone('win');
            setShowConfetti(true);
            setStarsShown(0);
            setChestOpened(false);
            setTimeout(() => setStarsShown(1), 300);
            setTimeout(() => setStarsShown(2), 650);
            setTimeout(() => setStarsShown(3), 1000);
            setXp((prev) => prev + activeLesson.xpReward);
            setStreak((prev) => prev + 1);
        }
    };

    return (
        <div
            className="min-h-screen w-full flex flex-col items-center justify-center p-4 font-sans"
            style={{ backgroundColor: THEME.outerBg, color: THEME.text }}
        >
            {/* Load Baloo 2 ExtraBold & Nunito Google Fonts + 6px Chunky Button Rules */}
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&family=Nunito:wght@600;700;800&display=swap');
        .font-chalk { font-family: 'Baloo 2', cursive; font-weight: 800; }
        .font-body { font-family: 'Nunito', sans-serif; }
        .chunky-btn {
          border-bottom-width: 6px;
          border-bottom-style: solid;
          transition: transform 0.08s cubic-bezier(.34,1.56,.64,1), border-bottom-width 0.08s ease;
        }
        .chunky-btn:active:not(:disabled) {
          transform: translateY(4px);
          border-bottom-width: 2px;
        }
        @keyframes confettiFall {
          0% { transform: translateY(-10px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(720px) rotate(540deg); opacity: 0; }
        }
        @keyframes gentleShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-4px); }
        }
        @keyframes popIn {
          0% { transform: scale(0.8); opacity: 0; }
          70% { transform: scale(1.06); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes floatUp {
          0% { transform: translateY(0) scale(0.9); opacity: 1; }
          100% { transform: translateY(-48px) scale(1.15); opacity: 0; }
        }
        .animate-shake { animation: gentleShake 0.4s ease; }
        .animate-pop { animation: popIn 0.35s cubic-bezier(.34,1.56,.64,1) forwards; }
        .animate-float-xp { animation: floatUp 0.9s ease-out forwards; }
      `}</style>

            {/* Mobile Device Frame */}
            <div
                className="w-full max-w-[390px] h-[760px] rounded-[36px] border-[8px] shadow-2xl overflow-hidden flex flex-col relative font-body"
                style={{ backgroundColor: THEME.bg, borderColor: THEME.track, color: THEME.text }}
            >
                <ConfettiBurst active={showConfetti} />
                {floatingXp && (
                    <div
                        className="pointer-events-none absolute top-14 right-6 z-50 font-extrabold text-base animate-float-xp"
                        style={{ color: THEME.yellow }}
                    >
                        {floatingXp}
                    </div>
                )}

                {/* Top Status Bar / App Header */}
                <div
                    className="px-5 pt-4 pb-3 flex items-center justify-between border-b-2"
                    style={{ backgroundColor: THEME.bg, borderColor: THEME.track }}
                >
                    <div className="flex items-center gap-2">
                        <span className="font-chalk text-2xl font-extrabold tracking-tight" style={{ color: THEME.primary }}>
                            Bujila
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setMuted(!muted)}
                            className="p-2 rounded-full border-2"
                            style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.primary }}
                            title={muted ? 'Unmute sounds' : 'Mute sounds'}
                        >
                            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        </button>
                        {screen !== 'splash' && screen !== 'onboarding' && (
                            <>
                                <div
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold"
                                    style={{ backgroundColor: THEME.card, color: THEME.coral }}
                                >
                                    <Flame size={14} fill={THEME.coral} /> {streak}
                                </div>
                                <div
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold"
                                    style={{ backgroundColor: THEME.card, color: THEME.text }}
                                >
                                    <Star size={14} fill={THEME.yellow} color={THEME.yellow} /> {xp} XP
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Main Scrollable Screen Content */}
                <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col">
                    {/* 1. SPLASH & WELCOME */}
                    {screen === 'splash' && (
                        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
                            <MascotGuru state="waving" size={145} />
                            <div className="space-y-1.5">
                                <h1 className="font-chalk text-4xl font-extrabold" style={{ color: THEME.primary }}>
                                    Bujila
                                </h1>
                                <p className="text-sm font-bold px-4" style={{ color: THEME.muted }}>
                                    Your friendly AI owl teacher for playful, bite-sized learning!
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    playTone('tap');
                                    setScreen('onboarding');
                                }}
                                className="chunky-btn w-full max-w-[240px] py-3.5 rounded-[22px] font-extrabold text-base flex items-center justify-center gap-2"
                                style={{
                                    backgroundColor: THEME.primary,
                                    borderBottomColor: THEME.primaryEdge,
                                    color: THEME.primaryText,
                                }}
                            >
                                Get Started <ChevronRight size={20} />
                            </button>
                        </div>
                    )}

                    {/* 2. ONBOARDING */}
                    {screen === 'onboarding' && (
                        <div className="flex-1 flex flex-col gap-5 py-2">
                            <div className="text-center">
                                <MascotGuru state="thinking" size={84} />
                                <h2 className="font-chalk text-2xl font-extrabold mt-2" style={{ color: THEME.text }}>
                                    Personalize Guru
                                </h2>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-extrabold uppercase" style={{ color: THEME.muted }}>
                                    Language
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {['English', 'Assamese', 'Hindi'].map((lang) => (
                                        <button
                                            key={lang}
                                            onClick={() => {
                                                playTone('tap');
                                                setSelectedLang(lang);
                                            }}
                                            className="chunky-btn py-2.5 rounded-[18px] text-xs font-extrabold"
                                            style={{
                                                backgroundColor: selectedLang === lang ? THEME.primary : THEME.card,
                                                borderBottomColor: selectedLang === lang ? THEME.primaryEdge : THEME.track,
                                                color: selectedLang === lang ? THEME.primaryText : THEME.text,
                                            }}
                                        >
                                            {lang}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-extrabold uppercase" style={{ color: THEME.muted }}>
                                    Class
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {['Class 4', 'Class 5', 'Class 6'].map((cls) => (
                                        <button
                                            key={cls}
                                            onClick={() => {
                                                playTone('tap');
                                                setSelectedClass(cls);
                                            }}
                                            className="chunky-btn py-2.5 rounded-[18px] text-xs font-extrabold"
                                            style={{
                                                backgroundColor: selectedClass === cls ? THEME.primary : THEME.card,
                                                borderBottomColor: selectedClass === cls ? THEME.primaryEdge : THEME.track,
                                                color: selectedClass === cls ? THEME.primaryText : THEME.text,
                                            }}
                                        >
                                            {cls}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-extrabold uppercase" style={{ color: THEME.muted }}>
                                    Daily Goal
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {['5 min', '10 min', '15 min'].map((goal) => (
                                        <button
                                            key={goal}
                                            onClick={() => {
                                                playTone('tap');
                                                setDailyGoal(goal);
                                            }}
                                            className="chunky-btn py-2.5 rounded-[18px] text-xs font-extrabold"
                                            style={{
                                                backgroundColor: dailyGoal === goal ? THEME.primary : THEME.card,
                                                borderBottomColor: dailyGoal === goal ? THEME.primaryEdge : THEME.track,
                                                color: dailyGoal === goal ? THEME.primaryText : THEME.text,
                                            }}
                                        >
                                            {goal}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                onClick={() => {
                                    playTone('tap');
                                    setScreen('home');
                                }}
                                className="chunky-btn mt-auto w-full py-3.5 rounded-[22px] font-extrabold text-base"
                                style={{
                                    backgroundColor: THEME.primary,
                                    borderBottomColor: THEME.primaryEdge,
                                    color: THEME.primaryText,
                                }}
                            >
                                Start Learning
                            </button>
                        </div>
                    )}

                    {/* 3. HOME: SUBJECT CARDS */}
                    {screen === 'home' && (
                        <div className="flex flex-col gap-4">
                            <div
                                className="rounded-[24px] p-4 flex items-center justify-between border-2"
                                style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                            >
                                <div>
                                    <p className="text-xs font-extrabold uppercase" style={{ color: THEME.primary }}>
                                        {selectedClass} • {selectedLang}
                                    </p>
                                    <h2 className="font-chalk text-2xl font-extrabold" style={{ color: THEME.text }}>
                                        Choose a Subject
                                    </h2>
                                </div>
                                <MascotGuru state="idle" size={62} />
                            </div>

                            <div className="space-y-3">
                                {SUBJECTS_DATA.map((subj) => (
                                    <button
                                        key={subj.id}
                                        onClick={() => {
                                            playTone('tap');
                                            setSelectedSubject(subj);
                                            setScreen('chapters');
                                        }}
                                        className="chunky-btn w-full p-4 rounded-[22px] flex items-center justify-between text-left"
                                        style={{
                                            backgroundColor: THEME.card,
                                            borderBottomColor: THEME.track,
                                            color: THEME.text,
                                        }}
                                    >
                                        <div className="flex items-center gap-3.5 flex-1">
                                            <div
                                                className="w-12 h-12 rounded-[16px] flex items-center justify-center font-chalk text-xl"
                                                style={{ backgroundColor: subj.color, color: THEME.text }}
                                            >
                                                {subj.id === 'science' && <Sparkles size={22} />}
                                                {subj.id === 'maths' && <Compass size={22} />}
                                                {subj.id === 'history' && <BookOpen size={22} />}
                                            </div>
                                            <div className="flex-1">
                                                <div className="font-chalk text-lg font-extrabold">{subj.title}</div>
                                                <div className="w-full h-2 rounded-full mt-1 overflow-hidden" style={{ backgroundColor: THEME.track }}>
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{ width: `${Math.round(subj.progress * 100)}%`, backgroundColor: subj.color }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <ChevronRight size={20} color={THEME.primary} className="ml-2" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 3B. CHAPTER LIST */}
                    {screen === 'chapters' && (
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-2.5">
                                <button
                                    onClick={() => setScreen('home')}
                                    className="p-2 rounded-[14px]"
                                    style={{ backgroundColor: THEME.card, color: THEME.text }}
                                >
                                    <ChevronLeft size={18} />
                                </button>
                                <h2 className="font-chalk text-2xl font-extrabold" style={{ color: THEME.text }}>
                                    {selectedSubject.title}
                                </h2>
                            </div>

                            <div className="space-y-3">
                                {selectedSubject.chapters.map((ch) => (
                                    <button
                                        key={ch.id}
                                        onClick={() => {
                                            playTone('tap');
                                            setSelectedChapter(ch);
                                            setScreen('lessonPath');
                                        }}
                                        className="chunky-btn w-full p-4 rounded-[22px] flex items-center justify-between text-left"
                                        style={{
                                            backgroundColor: selectedSubject.color,
                                            borderBottomColor: selectedSubject.edge,
                                            color: THEME.text,
                                        }}
                                    >
                                        <div>
                                            <div className="text-[11px] font-extrabold uppercase opacity-80">Chapter 1</div>
                                            <div className="font-chalk text-xl font-extrabold">{ch.title}</div>
                                            <div className="text-xs font-bold opacity-85">{ch.lessons.length} Lessons</div>
                                        </div>
                                        <ChevronRight size={22} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 3C. LESSON PATH */}
                    {screen === 'lessonPath' && (
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-2.5">
                                <button
                                    onClick={() => setScreen('chapters')}
                                    className="p-2 rounded-[14px]"
                                    style={{ backgroundColor: THEME.card, color: THEME.text }}
                                >
                                    <ChevronLeft size={18} />
                                </button>
                                <div>
                                    <p className="text-[10px] font-extrabold uppercase" style={{ color: THEME.primary }}>
                                        {selectedSubject.title}
                                    </p>
                                    <h2 className="font-chalk text-xl font-extrabold" style={{ color: THEME.text }}>
                                        {selectedChapter.title}
                                    </h2>
                                </div>
                            </div>

                            <div className="flex flex-col items-center gap-3.5 py-2 relative">
                                {selectedChapter.lessons.map((les, idx) => (
                                    <div
                                        key={les.id}
                                        className={`w-full flex items-center ${idx % 2 === 0 ? 'justify-start pl-1' : 'justify-end pr-1'
                                            }`}
                                    >
                                        <button
                                            disabled={!les.unlocked}
                                            onClick={() => {
                                                playTone('tap');
                                                setActiveLesson(les.data);
                                                setScreen('lessonIntro');
                                            }}
                                            className="chunky-btn w-[86%] p-3.5 rounded-[22px] flex items-center justify-between text-left"
                                            style={{
                                                backgroundColor: les.active ? THEME.primary : THEME.card,
                                                borderBottomColor: les.active ? THEME.primaryEdge : THEME.track,
                                                color: les.active ? THEME.primaryText : les.unlocked ? THEME.text : THEME.muted,
                                                opacity: les.unlocked ? 1 : 0.72,
                                            }}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-10 h-10 rounded-[16px] flex items-center justify-center"
                                                    style={{
                                                        backgroundColor: les.active ? '#FFFFFF' : THEME.track,
                                                        color: les.active ? THEME.primary : THEME.muted,
                                                    }}
                                                >
                                                    {les.unlocked ? <Play size={16} fill="currentColor" /> : <Lock size={16} />}
                                                </div>
                                                <div>
                                                    <div className="font-extrabold text-sm">{les.title}</div>
                                                    <div className="flex items-center gap-1 mt-0.5">
                                                        {[1, 2, 3].map((s) => (
                                                            <Star
                                                                key={s}
                                                                size={11}
                                                                fill={s <= les.stars ? THEME.yellow : 'none'}
                                                                color={s <= les.stars ? THEME.yellow : THEME.muted}
                                                            />
                                                        ))}
                                                        <span className="text-[10px] font-bold ml-1">+{les.xp} XP</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 3D. LESSON INTRO */}
                    {screen === 'lessonIntro' && (
                        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
                            <MascotGuru state="waving" size={130} />
                            <div className="space-y-1">
                                <p className="text-xs font-extrabold uppercase" style={{ color: THEME.primary }}>
                                    {activeLesson.subject}
                                </p>
                                <h2 className="font-chalk text-3xl font-extrabold" style={{ color: THEME.text }}>
                                    {activeLesson.title}
                                </h2>
                                <p className="text-xs font-bold px-4" style={{ color: THEME.muted }}>
                                    Tap the whiteboard during the lesson to interact with Guru! Earn up to +{activeLesson.xpReward} XP.
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    playTone('tap');
                                    setStepIndex(0);
                                    setScreen('lesson');
                                }}
                                className="chunky-btn w-full max-w-[260px] py-3.5 rounded-[22px] font-extrabold text-base flex items-center justify-center gap-2"
                                style={{
                                    backgroundColor: THEME.primary,
                                    borderBottomColor: THEME.primaryEdge,
                                    color: THEME.primaryText,
                                }}
                            >
                                Start Lesson <ChevronRight size={20} />
                            </button>
                            <button
                                onClick={() => setScreen('lessonPath')}
                                className="text-xs font-extrabold"
                                style={{ color: THEME.muted }}
                            >
                                Back to Lesson Path
                            </button>
                        </div>
                    )}

                    {/* 4. LESSON PLAYER */}
                    {screen === 'lesson' && (
                        <div className="flex flex-col gap-3.5 flex-1">
                            {/* Top Progress */}
                            <div className="flex items-center gap-2.5">
                                <button
                                    onClick={() => {
                                        stopSpeech();
                                        setScreen('lessonPath');
                                    }}
                                    className="p-2 rounded-[14px]"
                                    style={{ backgroundColor: THEME.card, color: THEME.text }}
                                >
                                    <ChevronLeft size={18} />
                                </button>
                                <div className="flex-1 h-3 rounded-full overflow-hidden" style={{ backgroundColor: THEME.track }}>
                                    <div
                                        className="h-full rounded-full transition-all duration-300"
                                        style={{
                                            width: `${((stepIndex + 1) / activeLesson.steps.length) * 100}%`,
                                            backgroundColor: THEME.success,
                                        }}
                                    />
                                </div>
                                <span className="text-xs font-extrabold" style={{ color: THEME.muted }}>
                                    {stepIndex + 1}/{activeLesson.steps.length}
                                </span>
                            </div>

                            {/* Whiteboard or Draw Canvas */}
                            {showDrawMode ? (
                                <DrawCanvas onClose={() => setShowDrawMode(false)} />
                            ) : (
                                <WhiteboardDiagram svgType={currentStep.svgType} />
                            )}

                            {/* Guru Mascot + Caption Bubble */}
                            <div
                                className="flex items-center gap-3 rounded-[22px] p-3 border-2"
                                style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                            >
                                <MascotGuru state={currentStep.mascotState} speaking={isPlaying} size={74} />
                                <div className="flex-1">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-[10px] font-extrabold uppercase" style={{ color: THEME.primary }}>
                                            Guru • {currentStep.mascotState}
                                        </span>
                                        <button onClick={() => setSpeechEnabled(!speechEnabled)} style={{ color: THEME.primary }}>
                                            {speechEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                                        </button>
                                    </div>
                                    <p className="text-xs leading-relaxed font-bold" style={{ color: THEME.text }}>
                                        {currentStep.caption}
                                    </p>
                                </div>
                            </div>

                            {/* Interactive Classroom Tools */}
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    onClick={() => {
                                        stopSpeech();
                                        setShowRaiseHand(true);
                                        setActiveQA(null);
                                    }}
                                    className="py-2.5 rounded-[18px] border-2 text-[11px] font-extrabold flex flex-col items-center gap-1"
                                    style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.text }}
                                >
                                    <Hand size={16} color={THEME.primary} /> Raise Hand
                                </button>
                                <button
                                    onClick={() => {
                                        stopSpeech();
                                        setShowTeachPip(true);
                                        setPipFeedback(null);
                                    }}
                                    className="py-2.5 rounded-[18px] border-2 text-[11px] font-extrabold flex flex-col items-center gap-1"
                                    style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.text }}
                                >
                                    <MessageCircle size={16} color={THEME.coral} /> Teach Pip
                                </button>
                                <button
                                    onClick={() => {
                                        stopSpeech();
                                        setShowDrawMode(!showDrawMode);
                                    }}
                                    className="py-2.5 rounded-[18px] border-2 text-[11px] font-extrabold flex flex-col items-center gap-1"
                                    style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.text }}
                                >
                                    <Pencil size={16} color={THEME.successEdge} /> Draw It
                                </button>
                            </div>

                            {/* Playback Controls */}
                            <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                                <button
                                    onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 0.75 : 1))}
                                    className="px-3 py-2.5 rounded-[16px] text-xs font-extrabold"
                                    style={{ backgroundColor: THEME.card, color: THEME.muted }}
                                >
                                    {speed}x
                                </button>
                                <button
                                    onClick={() => speakText(currentStep.narration)}
                                    className="p-2.5 rounded-[16px]"
                                    style={{ backgroundColor: THEME.card, color: THEME.text }}
                                >
                                    <RotateCcw size={18} />
                                </button>
                                <button
                                    onClick={() => (isPlaying ? stopSpeech() : speakText(currentStep.narration))}
                                    className="p-2.5 rounded-[16px]"
                                    style={{ backgroundColor: THEME.card, color: THEME.primary }}
                                >
                                    {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
                                </button>
                                <button
                                    onClick={handleNextStep}
                                    className="chunky-btn flex-1 py-3 rounded-[20px] font-extrabold text-sm flex items-center justify-center gap-1"
                                    style={{
                                        backgroundColor: THEME.primary,
                                        borderBottomColor: THEME.primaryEdge,
                                        color: THEME.primaryText,
                                    }}
                                >
                                    {stepIndex === activeLesson.steps.length - 1 ? 'Start Quiz' : 'Next'} <ChevronRight size={18} />
                                </button>
                            </div>

                            {/* Raise Hand Modal */}
                            {showRaiseHand && (
                                <div className="absolute inset-0 bg-[#1E1650]/50 z-30 flex items-end p-3">
                                    <div
                                        className="w-full rounded-[24px] p-4 border-2 space-y-3"
                                        style={{ backgroundColor: THEME.bg, borderColor: THEME.track }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-chalk text-xl font-extrabold" style={{ color: THEME.primary }}>
                                                Ask Guru!
                                            </h3>
                                            <button onClick={() => setShowRaiseHand(false)} style={{ color: THEME.muted }}>
                                                <X size={20} />
                                            </button>
                                        </div>
                                        {activeQA ? (
                                            <div className="p-3.5 rounded-[20px] space-y-2" style={{ backgroundColor: THEME.card }}>
                                                <p className="text-xs font-extrabold" style={{ color: THEME.primary }}>
                                                    {activeQA.question}
                                                </p>
                                                <p className="text-xs font-semibold leading-relaxed" style={{ color: THEME.text }}>
                                                    {activeQA.answer}
                                                </p>
                                                <button
                                                    onClick={() => setActiveQA(null)}
                                                    className="text-xs font-extrabold"
                                                    style={{ color: THEME.primary }}
                                                >
                                                    ← Ask another question
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {activeLesson.raiseHandQuestions.map((q) => (
                                                    <button
                                                        key={q.id}
                                                        onClick={() => setActiveQA(q)}
                                                        className="w-full text-left p-3.5 rounded-[18px] text-xs font-extrabold border-2"
                                                        style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.text }}
                                                    >
                                                        {q.question}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Teach Pip Modal */}
                            {showTeachPip && (
                                <div className="absolute inset-0 bg-[#1E1650]/50 z-30 flex items-end p-3">
                                    <div
                                        className="w-full rounded-[24px] p-4 border-2 space-y-3"
                                        style={{ backgroundColor: THEME.bg, borderColor: THEME.track }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-chalk text-xl font-extrabold" style={{ color: THEME.coral }}>
                                                Teach Pip!
                                            </h3>
                                            <button onClick={() => setShowTeachPip(false)} style={{ color: THEME.muted }}>
                                                <X size={20} />
                                            </button>
                                        </div>
                                        <p
                                            className="text-xs font-bold p-3.5 rounded-[18px]"
                                            style={{ backgroundColor: THEME.card, color: THEME.text }}
                                        >
                                            “{activeLesson.teachPip.question}”
                                        </p>
                                        {pipFeedback ? (
                                            <div
                                                className="p-3.5 rounded-[20px] border-2 text-xs font-bold space-y-2.5"
                                                style={{ backgroundColor: THEME.card, borderColor: THEME.success, color: THEME.text }}
                                            >
                                                <p className="font-extrabold" style={{ color: THEME.primary }}>Pip says:</p>
                                                <p>{pipFeedback}</p>
                                                <button
                                                    onClick={() => setShowTeachPip(false)}
                                                    className="chunky-btn w-full py-2.5 rounded-[18px] font-extrabold text-xs"
                                                    style={{
                                                        backgroundColor: THEME.primary,
                                                        borderBottomColor: THEME.primaryEdge,
                                                        color: THEME.primaryText,
                                                    }}
                                                >
                                                    Back to Lesson
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {activeLesson.teachPip.options.map((opt) => (
                                                    <button
                                                        key={opt.id}
                                                        onClick={() => setPipFeedback(opt.feedback)}
                                                        className="w-full text-left p-3.5 rounded-[18px] text-xs font-extrabold border-2"
                                                        style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.text }}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 5. QUIZ & REWARDS */}
                    {screen === 'quiz' && (
                        <div className="flex-1 flex flex-col justify-between py-2">
                            {quizFinished ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 animate-pop">
                                    <MascotGuru state="celebrating" size={125} />
                                    <h2 className="font-chalk text-3xl font-extrabold" style={{ color: THEME.text }}>
                                        Lesson Complete!
                                    </h2>

                                    {/* 1-3 Stars Landing One by One */}
                                    <div className="flex items-center gap-2 my-1">
                                        {[1, 2, 3].map((s) => (
                                            <Star
                                                key={s}
                                                size={38}
                                                className={`transition-all duration-300 ${starsShown >= s ? 'scale-110' : 'scale-75'
                                                    }`}
                                                style={{
                                                    color: starsShown >= s ? THEME.yellow : THEME.track,
                                                    fill: starsShown >= s ? THEME.yellow : 'none',
                                                }}
                                            />
                                        ))}
                                    </div>

                                    {/* Interactive Treasure Chest */}
                                    <button
                                        onClick={() => {
                                            if (!chestOpened) {
                                                playTone('win');
                                                setChestOpened(true);
                                                setXp((prev) => prev + 25);
                                                setShowConfetti(true);
                                                setTimeout(() => setShowConfetti(false), 1800);
                                            }
                                        }}
                                        className="chunky-btn w-full max-w-[260px] p-4 rounded-[22px] flex flex-col items-center gap-1"
                                        style={{
                                            backgroundColor: chestOpened ? THEME.success : THEME.yellow,
                                            borderBottomColor: chestOpened ? THEME.successEdge : THEME.yellowEdge,
                                            color: THEME.text,
                                        }}
                                    >
                                        <Award size={32} />
                                        <span className="font-extrabold text-sm">
                                            {chestOpened ? 'Bonus Unlocked: +25 XP!' : 'Tap Treasure Chest!'}
                                        </span>
                                    </button>

                                    <div className="flex items-center gap-3">
                                        <div
                                            className="px-4 py-2 rounded-[18px] border-2 font-extrabold text-sm"
                                            style={{ backgroundColor: THEME.card, borderColor: THEME.yellow, color: THEME.text }}
                                        >
                                            +{activeLesson.xpReward} XP
                                        </div>
                                        <div
                                            className="px-4 py-2 rounded-[18px] border-2 font-extrabold text-sm"
                                            style={{ backgroundColor: THEME.card, borderColor: THEME.coral, color: THEME.coral }}
                                        >
                                            {streak} Day Streak
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            playTone('tap');
                                            setScreen('home');
                                        }}
                                        className="chunky-btn w-full py-3.5 rounded-[22px] font-extrabold mt-2"
                                        style={{
                                            backgroundColor: THEME.primary,
                                            borderBottomColor: THEME.primaryEdge,
                                            color: THEME.primaryText,
                                        }}
                                    >
                                        Back to Quest Map
                                    </button>
                                </div>
                            ) : (
                                <div className={`flex flex-col gap-3 flex-1 ${wrongShake ? 'animate-shake' : ''}`}>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-extrabold uppercase" style={{ color: THEME.primary }}>
                                            Question {quizIndex + 1} of {activeLesson.quiz.length}
                                        </span>
                                        {combo >= 2 && (
                                            <span
                                                className="flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full animate-pop"
                                                style={{ backgroundColor: THEME.card, color: THEME.coral }}
                                            >
                                                <Flame size={12} fill={THEME.coral} /> {combo}x Combo
                                            </span>
                                        )}
                                    </div>

                                    {/* Guru Reaction + Speech Bubble */}
                                    <div
                                        className="flex items-center gap-2.5 p-2.5 rounded-[22px] border-2"
                                        style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                                    >
                                        <MascotGuru
                                            state={
                                                selectedOption === null
                                                    ? 'thinking'
                                                    : selectedOption === activeLesson.quiz[quizIndex].correctIndex
                                                        ? 'celebrating'
                                                        : 'encouraging'
                                            }
                                            size={54}
                                        />
                                        <p className="text-xs font-extrabold" style={{ color: THEME.text }}>
                                            {mascotLine || 'Take your best guess—you got this!'}
                                        </p>
                                    </div>

                                    <h3 className="font-chalk text-xl font-extrabold" style={{ color: THEME.text }}>
                                        {activeLesson.quiz[quizIndex].question}
                                    </h3>
                                    <div className="space-y-2.5">
                                        {activeLesson.quiz[quizIndex].options.map((opt, idx) => {
                                            const isCorrect = idx === activeLesson.quiz[quizIndex].correctIndex;
                                            const isSelected = selectedOption === idx;
                                            let bg = THEME.card;
                                            let edge = THEME.track;
                                            let txt = THEME.text;
                                            if (selectedOption !== null) {
                                                if (isCorrect) {
                                                    bg = THEME.success;
                                                    edge = THEME.successEdge;
                                                    txt = THEME.text;
                                                } else if (isSelected) {
                                                    bg = THEME.dangerBg;
                                                    edge = THEME.danger;
                                                    txt = THEME.danger;
                                                }
                                            }
                                            return (
                                                <button
                                                    key={opt}
                                                    onClick={() => handleAnswerQuiz(idx)}
                                                    className={`chunky-btn w-full p-3.5 rounded-[20px] text-left text-sm font-extrabold flex items-center justify-between transition-all ${selectedOption !== null && isCorrect ? 'animate-pop' : ''
                                                        }`}
                                                    style={{ backgroundColor: bg, borderBottomColor: edge, color: txt }}
                                                >
                                                    {opt}
                                                    {selectedOption !== null && isCorrect && <CheckCircle2 size={18} />}
                                                    {selectedOption !== null && isSelected && !isCorrect && <AlertCircle size={18} />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {selectedOption !== null && (
                                        <div
                                            className="p-3.5 rounded-[20px] border-2 text-xs font-bold leading-relaxed animate-pop"
                                            style={{ backgroundColor: THEME.card, borderColor: THEME.track, color: THEME.text }}
                                        >
                                            <span className="font-extrabold" style={{ color: THEME.primary }}>Why? </span>
                                            {activeLesson.quiz[quizIndex].explanation}
                                        </div>
                                    )}
                                    <button
                                        disabled={selectedOption === null}
                                        onClick={handleNextQuiz}
                                        className="chunky-btn mt-auto w-full py-3.5 rounded-[22px] font-extrabold text-sm"
                                        style={{
                                            backgroundColor: selectedOption !== null ? THEME.primary : THEME.track,
                                            borderBottomColor: selectedOption !== null ? THEME.primaryEdge : THEME.track,
                                            color: selectedOption !== null ? THEME.primaryText : THEME.muted,
                                            opacity: selectedOption !== null ? 1 : 0.7,
                                        }}
                                    >
                                        {quizIndex === activeLesson.quiz.length - 1 ? 'See Results' : 'Next Question'}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 6. PROFILE & BADGES */}
                    {screen === 'profile' && (
                        <div className="flex flex-col gap-4">
                            <div
                                className="rounded-[24px] p-4 flex items-center gap-3 border-2"
                                style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                            >
                                <MascotGuru state="celebrating" size={72} />
                                <div>
                                    <h2 className="font-chalk text-2xl font-extrabold" style={{ color: THEME.text }}>
                                        Student Explorer
                                    </h2>
                                    <p className="text-xs font-bold" style={{ color: THEME.muted }}>
                                        {selectedClass} • {selectedLang} • {dailyGoal}/day
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div
                                    className="p-4 rounded-[22px] border-2 text-center"
                                    style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                                >
                                    <Flame className="mx-auto mb-1" size={24} color={THEME.coral} fill={THEME.coral} />
                                    <div className="text-2xl font-extrabold" style={{ color: THEME.text }}>{streak}</div>
                                    <div className="text-[11px] font-bold" style={{ color: THEME.muted }}>Day Streak</div>
                                </div>
                                <div
                                    className="p-4 rounded-[22px] border-2 text-center"
                                    style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                                >
                                    <Star className="mx-auto mb-1" size={24} color={THEME.yellow} fill={THEME.yellow} />
                                    <div className="text-2xl font-extrabold" style={{ color: THEME.text }}>{xp}</div>
                                    <div className="text-[11px] font-bold" style={{ color: THEME.muted }}>Total XP</div>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-xs font-extrabold uppercase mb-2" style={{ color: THEME.muted }}>
                                    Badges
                                </h3>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { name: 'Cloud Pro', color: THEME.sky },
                                        { name: 'Fast Learner', color: THEME.yellow },
                                        { name: 'Kind Teacher', color: THEME.coral },
                                    ].map((b) => (
                                        <div
                                            key={b.name}
                                            className="p-3 rounded-[20px] border-2 flex flex-col items-center gap-1.5 text-center"
                                            style={{ backgroundColor: THEME.card, borderColor: THEME.track }}
                                        >
                                            <Award size={26} color={b.color} />
                                            <span className="text-[10px] font-extrabold" style={{ color: THEME.text }}>
                                                {b.name}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 7. INTERACTIVE AI VOICE AGENT */}
                    {screen === 'agent' && (
                        <AgentTab
                            selectedLang={selectedLang}
                            onLangChange={setSelectedLang}
                            playTone={playTone}
                            muted={muted}
                        />
                    )}
                </div>

                {/* Bottom Navigation Tab Bar */}
                {screen !== 'splash' && screen !== 'onboarding' && (
                    <BottomNav
                        screen={screen}
                        onNavigate={(id) => {
                            playTone('tap');
                            if (id === 'lesson') setStepIndex(0);
                            setScreen(id);
                        }}
                    />
                )}
            </div>
        </div>
    );
}