import { onMounted, ref } from 'vue';
import gsap from 'gsap';

/**
 * Run a fade-in-up animation when the element is mounted.
 * @param {Object} options - { y?: number, duration?: number, delay?: number, stagger?: number, ease?: string }
 */
export function useFadeInUp(options = {}) {
    const el = ref(null);
    const { y = 24, duration = 0.6, delay = 0, stagger = 0, ease = 'power2.out' } = options;

    onMounted(() => {
        if (!el.value) return;
        const targets = el.value.querySelectorAll('[data-animate]');
        const els = targets.length ? targets : [el.value];
        gsap.fromTo(
            els,
            { opacity: 0, y },
            { opacity: 1, y: 0, duration, delay, stagger: stagger || 0, ease }
        );
    });

    return el;
}

/**
 * Stagger animate children (e.g. cards in a grid).
 * @param {Object} options - { y?: number, duration?: number, stagger?: number, ease?: string }
 */
export function useStaggerChildren(options = {}) {
    const el = ref(null);
    const { y = 20, duration = 0.5, stagger = 0.08, ease = 'power2.out' } = options;

    onMounted(() => {
        if (!el.value) return;
        const children = el.value.children;
        if (!children.length) return;
        gsap.fromTo(
            children,
            { opacity: 0, y },
            { opacity: 1, y: 0, duration, stagger, ease }
        );
    });

    return el;
}

/**
 * Animate a single element with optional scale.
 */
export function useReveal(options = {}) {
    const el = ref(null);
    const { y = 16, scale = 0.98, duration = 0.6, delay = 0, ease = 'power2.out' } = options;

    onMounted(() => {
        if (!el.value) return;
        gsap.fromTo(
            el.value,
            { opacity: 0, y, scale },
            { opacity: 1, y: 0, scale: 1, duration, delay, ease }
        );
    });

    return el;
}

/**
 * Create a timeline for custom sequences (call from onMounted).
 */
export function useGsapTimeline() {
    return gsap.timeline;
}
