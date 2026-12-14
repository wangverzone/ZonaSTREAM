import { useEffect, useRef } from 'react';

const throttle = <T,>(fn: (arg: T) => void, delay: number) => {
  let time = Date.now();

  return (arg: T) => {
    if (time + delay - Date.now() <= 0) {
      fn(arg);
      time = Date.now();
    }
  };
};

export const useDraggable = (element?: HTMLElement | null, enabled = true) => {
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!element || !enabled) {
      dragStart.current = null;
      if (element && !enabled) {
        element.style.left = '';
        element.style.top = '';
        element.style.right = '';
        element.style.bottom = '';
      }
      return;
    }

    const startDrag = (clientX: number, clientY: number, target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (el?.closest('button, input, textarea, a, select')) return;
      const { left, top } = element.getBoundingClientRect();
      dragStart.current = { x: clientX - left, y: clientY - top };
    };

    const moveDrag = (clientX: number, clientY: number) => {
      if (!dragStart.current) return;
      const deltaX = clientX - dragStart.current.x;
      const deltaY = clientY - dragStart.current.y;
      element.style.right = 'auto';
      element.style.bottom = 'auto';
      element.style.left = `${Math.max(8, Math.min(window.innerWidth - element.offsetWidth - 8, deltaX))}px`;
      element.style.top = `${Math.max(8, Math.min(window.innerHeight - element.offsetHeight - 8, deltaY))}px`;
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (!(event.button === 0 && event.buttons === 1)) return;
      startDrag(event.clientX, event.clientY, event.target);
    };

    const handleMouseMove = throttle((event: MouseEvent) => {
      moveDrag(event.clientX, event.clientY);
    }, 16);

    const handleTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      startDrag(touch.clientX, touch.clientY, event.target);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!dragStart.current) return;
      const touch = event.touches[0];
      if (!touch) return;
      if (event.cancelable) event.preventDefault();
      moveDrag(touch.clientX, touch.clientY);
    };

    const stopDrag = () => {
      dragStart.current = null;
    };

    element.addEventListener('mousedown', handleMouseDown);
    element.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('mouseup', stopDrag);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('touchend', stopDrag);
    document.addEventListener('touchcancel', stopDrag);
    document.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      element.removeEventListener('mousedown', handleMouseDown);
      element.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('mouseup', stopDrag);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('touchend', stopDrag);
      document.removeEventListener('touchcancel', stopDrag);
      document.removeEventListener('touchmove', handleTouchMove);
    };
  }, [element, enabled]);
};
