import { useRef, useEffect, useState, useCallback } from 'react';
import { ArrowLeft, Eraser, RotateCcw, Undo2, Hand } from 'lucide-react';

const PEN_COLORS = [
    '#1E1B4B', '#7C3AED', '#2563EB', '#059669', '#D97706', '#DB2777', '#EF4444',
];
const PEN_SIZES = [2, 4, 6, 10];
const PAGE_EXTEND = 2000; // px added to virtual height when near bottom
const EXTEND_THRESHOLD = 400; // px from bottom that triggers extend

export interface Stroke {
    color: string;
    size: number;
    eraser: boolean;
    points: { x: number; y: number }[];
}

type Props = {
    initialTitle?: string;
    initialStrokes?: Stroke[];
    initialVirtualHeight?: number;
    onSave: (title: string, strokes: Stroke[], virtualHeight: number) => void;
    onDiscard: () => void;
};

export function NoteCanvas({ initialTitle = '', initialStrokes = [], initialVirtualHeight = 0, onSave, onDiscard }: Props) {
    const bgCanvasRef = useRef<HTMLCanvasElement>(null);
    const drawCanvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const [title, setTitle] = useState(initialTitle);
    const [tool, setTool] = useState<'pen' | 'eraser' | 'pan'>('pen');
    const [penColor, setPenColor] = useState('#1E1B4B');
    const [penSize, setPenSize] = useState(4);
    const [showPalette, setShowPalette] = useState(false);
    const [strokes, setStrokes] = useState<Stroke[]>(initialStrokes);

    // Virtual canvas state — all in refs to avoid re-render on every pan frame
    const screenSizeRef = useRef({ w: 0, h: 0 });
    const virtualHRef = useRef(0); // total virtual height
    const panYRef = useRef(0);     // scroll offset (0 = top, positive = scrolled down)

    const isDrawingRef = useRef(false);
    const currentStrokeRef = useRef<Stroke | null>(null);

    // Pan gesture tracking
    const isPanningRef = useRef(false);
    const panStartTouchRef = useRef({ y: 0, panY: 0 });

    const strokesRef = useRef<Stroke[]>(initialStrokes);
    strokesRef.current = strokes;

    // Draw ruled-line background on bg canvas (virtual space, clipped to screen)
    const drawBackground = useCallback(() => {
        const bg = bgCanvasRef.current;
        if (!bg) return;
        const ctx = bg.getContext('2d')!;
        const { w, h } = screenSizeRef.current;
        const panY = panYRef.current;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);

        const lineH = 32;
        ctx.strokeStyle = '#E4E7F0';
        ctx.lineWidth = 0.8;
        // Draw lines that are visible in current viewport (virtual y = screen y + panY)
        const firstLine = Math.ceil((panY + 48) / lineH) * lineH;
        for (let vy = firstLine; vy < panY + h; vy += lineH) {
            const sy = vy - panY; // screen y
            ctx.beginPath();
            ctx.moveTo(0, sy);
            ctx.lineTo(w, sy);
            ctx.stroke();
        }

        ctx.strokeStyle = '#FECACA';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(44, 0);
        ctx.lineTo(44, h);
        ctx.stroke();
    }, []);

    // Redraw all strokes onto draw canvas, offset by panY
    const redrawStrokes = useCallback((strokeList: Stroke[]) => {
        const draw = drawCanvasRef.current;
        if (!draw) return;
        const ctx = draw.getContext('2d')!;
        const { w, h } = screenSizeRef.current;
        const panY = panYRef.current;

        ctx.clearRect(0, 0, w, h);
        for (const stroke of strokeList) {
            if (!stroke || !stroke.points || stroke.points.length < 2) continue;
            ctx.globalCompositeOperation = stroke.eraser ? 'destination-out' : 'source-over';
            ctx.strokeStyle = stroke.eraser ? 'rgba(0,0,0,1)' : stroke.color;
            ctx.lineWidth = stroke.eraser ? stroke.size * 6 : stroke.size;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            // translate virtual → screen
            ctx.moveTo(stroke.points[0].x, stroke.points[0].y - panY);
            for (let i = 1; i < stroke.points.length; i++) {
                ctx.lineTo(stroke.points[i].x, stroke.points[i].y - panY);
            }
            ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
    }, []);

    const repaint = useCallback(() => {
        drawBackground();
        redrawStrokes(strokesRef.current);
    }, [drawBackground, redrawStrokes]);

    const initCanvas = useCallback(() => {
        const container = containerRef.current;
        const bg = bgCanvasRef.current;
        const draw = drawCanvasRef.current;
        if (!container || !bg || !draw) return;

        const w = container.clientWidth;
        const h = container.clientHeight;
        screenSizeRef.current = { w, h };

        if (virtualHRef.current === 0) {
            virtualHRef.current = initialVirtualHeight > 0 ? initialVirtualHeight : h * 4;
        }

        bg.width = w; bg.height = h;
        draw.width = w; draw.height = h;

        repaint();
    }, [repaint]);

    useEffect(() => {
        initCanvas();
        const ro = new ResizeObserver(initCanvas);
        if (containerRef.current) ro.observe(containerRef.current);
        return () => ro.disconnect();
    }, [initCanvas]);

    // Convert screen coords to virtual coords
    const screenToVirtual = (sx: number, sy: number) => ({
        x: sx,
        y: sy + panYRef.current,
    });

    const getScreenPos = (e: React.TouchEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = drawCanvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        if ('touches' in e) {
            const t = e.touches[0];
            return { x: t.clientX - rect.left, y: t.clientY - rect.top };
        }
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const maybeExtend = (virtualY: number) => {
        if (virtualY > virtualHRef.current - EXTEND_THRESHOLD) {
            virtualHRef.current += PAGE_EXTEND;
        }
    };

    // Draw a single segment live (virtual coords → screen)
    const paintSegment = (from: { x: number; y: number }, to: { x: number; y: number }, isEraser: boolean) => {
        const ctx = drawCanvasRef.current!.getContext('2d')!;
        const panY = panYRef.current;
        ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
        ctx.beginPath();
        ctx.moveTo(from.x, from.y - panY);
        ctx.lineTo(to.x, to.y - panY);
        ctx.strokeStyle = isEraser ? 'rgba(0,0,0,1)' : penColor;
        ctx.lineWidth = isEraser ? penSize * 6 : penSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
    };

    const paintDot = (pos: { x: number; y: number }, isEraser: boolean) => {
        const ctx = drawCanvasRef.current!.getContext('2d')!;
        const panY = panYRef.current;
        ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y - panY, (isEraser ? penSize * 3 : penSize) / 2, 0, Math.PI * 2);
        ctx.fillStyle = isEraser ? 'rgba(0,0,0,1)' : penColor;
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    };

    const onTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        if (tool === 'pan' || e.touches.length === 2) {
            // Pan mode
            isPanningRef.current = true;
            panStartTouchRef.current = { y: e.touches[0].clientY, panY: panYRef.current };
            return;
        }
        const screen = getScreenPos(e);
        const virt = screenToVirtual(screen.x, screen.y);
        maybeExtend(virt.y);
        isDrawingRef.current = true;
        currentStrokeRef.current = { color: penColor, size: penSize, eraser: tool === 'eraser', points: [virt] };
        paintDot(virt, tool === 'eraser');
    };

    const onTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        if (isPanningRef.current) {
            const dy = panStartTouchRef.current.y - e.touches[0].clientY;
            const newPanY = Math.max(0, Math.min(
                panStartTouchRef.current.panY + dy,
                virtualHRef.current - screenSizeRef.current.h
            ));
            panYRef.current = newPanY;
            repaint();
            return;
        }
        if (!isDrawingRef.current || !currentStrokeRef.current) return;
        const screen = getScreenPos(e);
        const virt = screenToVirtual(screen.x, screen.y);
        maybeExtend(virt.y);
        const prev = currentStrokeRef.current.points.at(-1)!;
        currentStrokeRef.current.points.push(virt);
        paintSegment(prev, virt, tool === 'eraser');
    };

    const onTouchEnd = () => {
        isPanningRef.current = false;
        if (!isDrawingRef.current || !currentStrokeRef.current) return;
        isDrawingRef.current = false;
        const finished = currentStrokeRef.current;
        currentStrokeRef.current = null;
        if (finished.points.length > 0) {
            setStrokes(prev => [...prev, finished]);
        }
    };

    // Mouse equivalents (desktop/dev)
    const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (tool === 'pan') return;
        const screen = { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY };
        const virt = screenToVirtual(screen.x, screen.y);
        isDrawingRef.current = true;
        currentStrokeRef.current = { color: penColor, size: penSize, eraser: tool === 'eraser', points: [virt] };
        paintDot(virt, tool === 'eraser');
    };

    const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isDrawingRef.current || !currentStrokeRef.current) return;
        const screen = { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY };
        const virt = screenToVirtual(screen.x, screen.y);
        const prev = currentStrokeRef.current.points.at(-1)!;
        currentStrokeRef.current.points.push(virt);
        paintSegment(prev, virt, tool === 'eraser');
    };

    const onMouseUp = () => {
        if (!isDrawingRef.current || !currentStrokeRef.current) return;
        isDrawingRef.current = false;
        const finished = currentStrokeRef.current;
        currentStrokeRef.current = null;
        if (finished.points.length > 0) setStrokes(prev => [...prev, finished]);
    };

    const undo = () => {
        setStrokes(prev => {
            const next = prev.slice(0, -1);
            strokesRef.current = next;
            redrawStrokes(next);
            return next;
        });
    };

    const clearAll = () => {
        setStrokes([]);
        strokesRef.current = [];
        redrawStrokes([]);
    };

    return (
        <div className="fixed inset-0 flex flex-col bg-white" style={{ zIndex: 50 }}>
            {/* Top bar */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 bg-white shrink-0">
                <button onClick={onDiscard} className="shrink-0 p-1 -ml-1">
                    <ArrowLeft size={20} color="#1E1B4B" />
                </button>
                <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Titlu notiță..."
                    className="flex-1 text-sm text-[#1E1B4B] placeholder-gray-300 outline-none"
                    style={{ fontWeight: 500 }}
                />
                <button
                    onClick={() => onSave(title.trim() || 'Notiță nouă', strokes, virtualHRef.current)}
                    className="shrink-0 rounded-xl px-4 py-1.5 text-xs text-white"
                    style={{ background: '#7C3AED', fontWeight: 600 }}
                >
                    Salvează
                </button>
            </div>

            {/* Canvas viewport */}
            <div ref={containerRef} className="flex-1 relative overflow-hidden">
                <canvas ref={bgCanvasRef} className="absolute inset-0 w-full h-full" />
                <canvas
                    ref={drawCanvasRef}
                    className="absolute inset-0 w-full h-full touch-none"
                    style={{ cursor: tool === 'pan' ? 'grab' : tool === 'eraser' ? 'cell' : 'crosshair' }}
                    onMouseDown={onMouseDown}
                    onMouseMove={onMouseMove}
                    onMouseUp={onMouseUp}
                    onMouseLeave={onMouseUp}
                    onTouchStart={onTouchStart}
                    onTouchMove={onTouchMove}
                    onTouchEnd={onTouchEnd}
                />
            </div>

            {/* Toolbar */}
            <div className="px-4 pt-2 pb-3 bg-white border-t border-gray-100 shrink-0"
                style={{ boxShadow: '0 -2px 12px rgba(0,0,0,0.06)' }}>
                {showPalette && (
                    <div className="flex items-center justify-center gap-2.5 mb-3">
                        {PEN_COLORS.map((c) => (
                            <button key={c}
                                onClick={() => { setPenColor(c); setTool('pen'); setShowPalette(false); }}
                                className="rounded-full transition-transform"
                                style={{
                                    width: 22, height: 22, background: c,
                                    transform: penColor === c && tool === 'pen' ? 'scale(1.3)' : 'scale(1)',
                                    outline: penColor === c && tool === 'pen' ? `2px solid ${c}` : 'none',
                                    outlineOffset: 2,
                                }} />
                        ))}
                    </div>
                )}

                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                        {PEN_SIZES.map((s) => {
                            const active = tool === 'pen' && penSize === s;
                            return (
                                <button key={s}
                                    onClick={() => { setPenSize(s); setTool('pen'); }}
                                    className="flex items-center justify-center rounded-lg"
                                    style={{ width: 34, height: 34, background: active ? '#F3F0FF' : 'transparent' }}>
                                    <div className="rounded-full" style={{
                                        width: s + 2, height: s + 2,
                                        background: active ? penColor : '#D1D5DB',
                                    }} />
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-1">
                        {/* Color */}
                        <button onClick={() => setShowPalette(v => !v)}
                            className="flex items-center justify-center rounded-lg"
                            style={{ width: 34, height: 34, background: showPalette ? '#F3F0FF' : 'transparent' }}>
                            <div className="rounded-full" style={{
                                width: 18, height: 18, background: penColor,
                                border: '2px solid rgba(0,0,0,0.1)',
                            }} />
                        </button>

                        {/* Pan toggle */}
                        <button onClick={() => setTool(t => t === 'pan' ? 'pen' : 'pan')}
                            className="flex items-center justify-center rounded-lg"
                            style={{ width: 34, height: 34, background: tool === 'pan' ? '#EFF6FF' : 'transparent' }}>
                            <Hand size={17} color={tool === 'pan' ? '#2563EB' : '#9CA3AF'} />
                        </button>

                        {/* Eraser */}
                        <button onClick={() => setTool(t => t === 'eraser' ? 'pen' : 'eraser')}
                            className="flex items-center justify-center rounded-lg"
                            style={{ width: 34, height: 34, background: tool === 'eraser' ? '#FEF3C7' : 'transparent' }}>
                            <Eraser size={17} color={tool === 'eraser' ? '#D97706' : '#9CA3AF'} />
                        </button>

                        {/* Undo */}
                        <button onClick={undo}
                            className="flex items-center justify-center rounded-lg"
                            style={{ width: 34, height: 34 }}>
                            <Undo2 size={15} color="#9CA3AF" />
                        </button>

                        {/* Clear */}
                        <button onClick={clearAll}
                            className="flex items-center justify-center rounded-lg"
                            style={{ width: 34, height: 34 }}>
                            <RotateCcw size={15} color="#9CA3AF" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
