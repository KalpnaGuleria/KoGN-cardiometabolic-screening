import { useEffect, useRef } from 'react';

// A single artwork stays behind all four homepage scenes.
const views = [
  [0, 0, 1],
  [-6, 3, 1.18],
  [-3, -4, 1.26],
  [2, 1, 1.08],
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const ease = value => value * value * (3 - 2 * value);
const mix = (start, end, amount) => start + (end - start) * amount;

export default function HelixScene({ sectionsRef }) {
  const artworkRef = useRef(null);

  useEffect(() => {
    const artwork = artworkRef.current;
    const sections = sectionsRef.current;
    if (!artwork || !sections) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    const update = () => {
      frame = 0;
      if (motion.matches) {
        artwork.style.removeProperty('transform');
        return;
      }

      const pages = [...sections.querySelectorAll('.kogn-scene')];
      const offset = -sections.getBoundingClientRect().top;
      let index = 0;
      while (index < views.length - 2 && offset >= pages[index + 1].offsetTop) index++;
      const start = pages[index].offsetTop;
      const end = pages[index + 1].offsetTop;
      const progress = ease(clamp((offset - start) / Math.max(1, end - start), 0, 1));
      const [x, y, scale] = views[index].map((value, axis) => mix(value, views[index + 1][axis], progress));
      artwork.style.transform = `translate3d(${x}%, ${y}%, 0) scale(${scale})`;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const sizes = new ResizeObserver(schedule);
    sizes.observe(sections);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    update();
    return () => {
      sizes.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [sectionsRef]);

  return <div className="kogn-helix-art" ref={artworkRef} />;
}
