// Content is fully visible by default. The attribute only starts a one-shot animation.
export function observeEntrances(elements: Iterable<Element>) {
  if (typeof IntersectionObserver !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.setAttribute("data-entered", "");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -5% 0px" });
  for (const element of elements) observer.observe(element);
  return () => observer.disconnect();
}

export function stageAt(top: number, travel: number, count: number) {
  const fraction = Math.max(0, Math.min(1, (96 - top) / travel));
  return Math.min(count - 1, Math.floor(fraction * count));
}

// A manual choice owns the walkthrough until Follow scroll is explicitly restored.
export function followStages(panel: HTMLElement, manual: boolean, count: number, select: (index: number) => void) {
  if (manual) return;
  const track = panel.parentElement;
  if (!track) return;
  let frame = 0;
  let last = -1;
  function measure() {
    frame = 0;
    if (!track || getComputedStyle(panel).position !== "sticky") return;
    const rect = track.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const travel = track.clientHeight - panel.offsetHeight;
    if (travel <= 0) return;
    const next = stageAt(rect.top, travel, count);
    if (next !== last) select(next);
    last = next;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure);
  }
  schedule();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  return () => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    cancelAnimationFrame(frame);
  };
}
