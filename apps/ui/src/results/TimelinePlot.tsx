import { Box, Stack, Typography } from "@mui/material";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { clockTime, relativeTime, timelineTicks } from "./timelineScale";

export const timelineLabelWidth = 180;
export const timelineGap = 8;

export function TimelinePlot({ start, end, origin, showRuler, children }: {
  start: number;
  end: number;
  origin: number;
  showRuler: boolean;
  children: ReactNode;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const scaleAnchor = useRef<HTMLDivElement>(null);
  const scaleViewport = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState<{ left: number; top: number; width: number } | null>(null);
  const [width, setWidth] = useState(0);
  const line = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const relativeLabel = useRef<HTMLDivElement>(null);
  const clockLabel = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const bounds = useRef<DOMRect | null>(null);
  const animation = useRef<number | null>(null);
  useEffect(() => {
    const element = plot.current;
    if (!element) return;
    const measure = () => {
      bounds.current = null;
      setWidth(element.getBoundingClientRect().width);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const ticks = useMemo(() => timelineTicks(start, end, width), [start, end, width]);
  const showDate = new Date(start).toDateString() !== new Date(end).toDateString();
  const scaleHeight = showDate ? 72 : 64;
  useLayoutEffect(() => {
    const container = frame.current;
    const anchor = scaleAnchor.current;
    if (!container || !anchor) return;
    const scroller = container.closest("main");
    const measure = () => {
      const bounds = container.getBoundingClientRect();
      const anchorBounds = anchor.getBoundingClientRect();
      const viewport = scroller?.getBoundingClientRect();
      const bottom = viewport?.bottom ?? window.innerHeight;
      const top = viewport?.top ?? 0;
      const next = anchorBounds.bottom > bottom && bounds.top < bottom - scaleHeight && bounds.bottom > top
        ? { left: anchorBounds.left, top: bottom - scaleHeight, width: anchorBounds.width }
        : null;
      setPinned((previous) => previous?.left === next?.left && previous?.top === next?.top && previous?.width === next?.width ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    if (scroller) observer.observe(scroller);
    scroller?.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      scroller?.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [scaleHeight]);
  const milliseconds = end - start < 10_000;
  const hideRuler = useCallback(() => {
    pointer.current = null;
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    animation.current = null;
    if (line.current) line.current.style.visibility = "hidden";
    if (popup.current) popup.current.style.visibility = "hidden";
  }, []);
  const drawRuler = useCallback(() => {
    animation.current = null;
    const position = pointer.current;
    const rect = bounds.current ?? plot.current?.getBoundingClientRect();
    if (!position || !rect || !rect.width || position.x < rect.left || position.x > rect.right ||
      position.y < rect.top || position.y > rect.bottom) {
      hideRuler();
      return;
    }
    bounds.current = rect;
    const x = position.x - rect.left;
    const moment = Math.round(start + x / rect.width * (end - start));
    if (line.current) {
      line.current.style.transform = `translateX(${x}px)`;
      line.current.style.visibility = "visible";
    }
    if (popup.current) {
      popup.current.style.transform = `translateX(${Math.max(0, Math.min(x - 92, rect.width - 184))}px)`;
      popup.current.style.visibility = "visible";
    }
    if (relativeLabel.current) relativeLabel.current.textContent = `${relativeTime(moment - origin)} from start`;
    if (clockLabel.current) clockLabel.current.textContent = clockTime(moment, showDate, true);
  }, [start, end, origin, showDate, hideRuler]);
  useEffect(() => {
    if (!showRuler) return;
    const invalidate = () => { bounds.current = null; hideRuler(); };
    window.addEventListener("scroll", invalidate, true);
    window.addEventListener("resize", invalidate);
    return () => {
      window.removeEventListener("scroll", invalidate, true);
      window.removeEventListener("resize", invalidate);
      hideRuler();
    };
  }, [showRuler, hideRuler]);
  function move(event: PointerEvent<HTMLDivElement>) {
    if (!showRuler || event.pointerType === "touch") return;
    pointer.current = { x: event.clientX, y: event.clientY };
    if (animation.current === null) animation.current = requestAnimationFrame(drawRuler);
  }
  return <Box ref={frame} sx={{ minWidth: 0 }}>
    <Box sx={{ overflowX: "auto", overflowY: "hidden" }} onScroll={(event) => {
      if (scaleViewport.current) scaleViewport.current.scrollLeft = event.currentTarget.scrollLeft;
    }}>
    <Box sx={{ minWidth: 560, p: 0.5 }}>
      <Box sx={{ position: "relative" }} onPointerMove={showRuler ? move : undefined} onPointerLeave={hideRuler}>
        {children}
        <Box ref={plot} aria-hidden sx={{ position: "absolute", top: 0, bottom: 0, left: timelineLabelWidth + timelineGap, right: 0, pointerEvents: "none", zIndex: 2 }}>
          {showRuler && <Box ref={line} sx={{ position: "absolute", left: 0, top: 0, bottom: 0,
            borderLeft: "1px solid", borderColor: "text.primary", opacity: 0.8, visibility: "hidden", willChange: "transform" }} />}
        </Box>
      </Box>
    </Box>
    </Box>
    <Box ref={scaleAnchor} sx={{ height: scaleHeight, display: "flow-root" }}>
    <Box ref={scaleViewport} sx={{
      position: pinned ? "fixed" : "relative", ...(pinned ? { left: pinned.left, top: pinned.top, width: pinned.width } : {}),
      zIndex: 3, overflow: "hidden", bgcolor: "background.default",
    }}>
      <Box sx={{ minWidth: 560, p: 0.5 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: `${timelineLabelWidth}px minmax(0, 1fr)`, gap: `${timelineGap}px`, mt: 1 }}>
        <span />
        <Box sx={{ position: "relative", height: showDate ? 56 : 48, borderTop: 1, borderColor: "divider" }}>
          {ticks.map((time, index) => {
            const last = index === ticks.length - 1;
            const first = index === 0;
            const fraction = end === start ? 0 : (time - start) / (end - start);
            return <Box key={time} sx={{
              position: "absolute", top: 0, left: `${fraction * 100}%`,
              transform: first ? "none" : last ? "translateX(-100%)" : "translateX(-50%)",
              textAlign: first ? "left" : last ? "right" : "center", whiteSpace: "nowrap",
            }}>
              <Box sx={{ position: "absolute", top: 0, left: first ? 0 : last ? "100%" : "50%", height: 6, borderLeft: 1, borderColor: "divider" }} />
              <Typography variant="caption" component="div" color="text.secondary" sx={{ mt: 0.75 }}>{relativeTime(time - origin)}</Typography>
              <Typography variant="caption" component="div" color="text.secondary">{clockTime(time, showDate, milliseconds)}</Typography>
            </Box>;
          })}
          {showRuler && <Stack ref={popup} sx={{
            position: "absolute", top: 0, left: 0, zIndex: 3, visibility: "hidden", willChange: "transform",
            width: 184, px: 1, py: 0.5, bgcolor: "background.paper", color: "text.primary",
            border: 1, borderColor: "divider", borderRadius: 1, boxShadow: 3, pointerEvents: "none",
          }}>
            <Typography ref={relativeLabel} component="div" variant="caption" fontWeight={600} />
            <Typography ref={clockLabel} component="div" variant="caption" color="text.secondary" />
          </Stack>}
        </Box>
      </Box>
      </Box>
    </Box>
    </Box>
  </Box>;
}
