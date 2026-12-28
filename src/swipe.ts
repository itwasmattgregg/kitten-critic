/**
 * Makes a card draggable left and right. While it is dragged the card gets
 * CSS variables that site.css turns into movement, tilt and a YES/NO stamp;
 * letting go past the threshold reports a verdict.
 */
export const SWIPE_THRESHOLD = 90;

export function makeSwipeable(
  card: HTMLElement,
  onVerdict: (yes: boolean) => void,
): () => void {
  let startX = 0;
  let dx = 0;
  let pointer: number | null = null;

  function reset() {
    pointer = null;
    card.removeAttribute("data-dragging");
    for (const name of ["--tx", "--rot", "--stamp-yes", "--stamp-no"]) {
      card.style.removeProperty(name);
    }
  }

  function down(event: PointerEvent) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as Element).closest("button, a")) return;
    pointer = event.pointerId;
    startX = event.clientX;
    dx = 0;
    card.setPointerCapture(pointer);
    card.setAttribute("data-dragging", "true");
  }

  function move(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    dx = event.clientX - startX;
    const pull = Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1);
    card.style.setProperty("--tx", `${dx}px`);
    card.style.setProperty("--rot", `${dx / 16 - 2}deg`);
    card.style.setProperty("--stamp-yes", dx > 0 ? String(pull) : "0");
    card.style.setProperty("--stamp-no", dx < 0 ? String(pull) : "0");
  }

  function up(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    const moved = dx;
    reset();
    if (Math.abs(moved) >= SWIPE_THRESHOLD) onVerdict(moved > 0);
  }

  card.addEventListener("pointerdown", down);
  card.addEventListener("pointermove", move);
  card.addEventListener("pointerup", up);
  card.addEventListener("pointercancel", up);

  return () => {
    reset();
    card.removeEventListener("pointerdown", down);
    card.removeEventListener("pointermove", move);
    card.removeEventListener("pointerup", up);
    card.removeEventListener("pointercancel", up);
  };
}
