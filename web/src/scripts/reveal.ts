import { gsap } from 'gsap';

/**
 * Aparición suave de los elementos [data-reveal] al entrar en pantalla.
 * Elementos hermanos que entran juntos se escalonan. Sin animación con prefers-reduced-motion.
 */
export function initReveal() {
  const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
      if (!visible.length) return;
      visible.forEach((el) => io.unobserve(el));
      gsap.to(visible, {
        opacity: 1,
        y: 0,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.08,
        onComplete: () => visible.forEach((el) => el.classList.add('is-revealed')),
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  );

  els.forEach((el) => {
    gsap.set(el, { opacity: 0, y: 28 });
    io.observe(el);
  });
}
