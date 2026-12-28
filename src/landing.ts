import "./site.css";
import { makeSwipeable } from "./swipe";

/**
 * The practice round on the landing page: three cards that behave like the
 * real voting screen. Nothing here is sent anywhere.
 */
function practiceDeck(deck: HTMLElement) {
  const cards = [...deck.querySelectorAll<HTMLElement>(".kc-card")];
  const controls = deck.querySelector<HTMLElement>("[data-controls]")!;
  const done = deck.querySelector<HTMLElement>("[data-done]")!;
  const again = deck.querySelector<HTMLButtonElement>("[data-again]")!;
  const count = deck.querySelector<HTMLElement>("[data-count]")!;
  const tally = deck.querySelector<HTMLElement>("[data-tally]")!;
  const result = deck.querySelector<HTMLElement>("[data-result]")!;
  const status = deck.querySelector<HTMLElement>("[role=status]")!;
  const [noButton, yesButton] = [
    ...controls.querySelectorAll<HTMLButtonElement>("button"),
  ];

  let verdicts: boolean[] = [];
  let unbind = () => {};

  function render() {
    const current = verdicts.length;
    const finished = current >= cards.length;
    const yes = verdicts.filter(Boolean).length;
    const no = current - yes;

    cards.forEach((card, index) => {
      const pos = index - current;
      card.dataset.pos = pos < 0 ? "gone" : String(pos);
      if (pos < 0) card.dataset.verdict = verdicts[index] ? "yes" : "no";
      else delete card.dataset.verdict;
      card.toggleAttribute("aria-hidden", pos !== 0);
    });

    unbind();
    const top = cards[current];
    unbind = top ? makeSwipeable(top, rule) : () => {};

    count.textContent = `${Math.min(current + 1, cards.length)} / ${cards.length}`;
    tally.textContent = `${yes} yes · ${no} no`;
    result.textContent = `${yes} yes, ${no} no.`;
    controls.hidden = finished;
    done.hidden = !finished;

    const letter = top?.dataset.letter ?? "";
    noButton?.setAttribute("aria-label", `No to exhibit ${letter}`);
    yesButton?.setAttribute("aria-label", `Yes to exhibit ${letter}`);
  }

  function rule(yes: boolean, fromKeyboard = false) {
    if (verdicts.length >= cards.length) return;
    const letter = cards[verdicts.length]?.dataset.letter;
    verdicts.push(yes);
    render();
    const left = cards.length - verdicts.length;
    status.textContent = left
      ? `Exhibit ${letter}: ${yes ? "yes" : "no"}. ${left} to go.`
      : `Practice round over. ${result.textContent}`;
    // the buttons have just been replaced; keep keyboard focus in the deck
    if (!left && fromKeyboard) again.focus();
  }

  noButton?.addEventListener("click", (e) => rule(false, e.detail === 0));
  yesButton?.addEventListener("click", (e) => rule(true, e.detail === 0));
  again.addEventListener("click", () => {
    verdicts = [];
    status.textContent = "";
    render();
    yesButton?.focus();
  });

  render();
}

/**
 * Fade sections in as they scroll into view. Elements are only hidden once
 * this has run, so the page is complete without JavaScript, and the CSS only
 * animates when the visitor hasn't asked for reduced motion.
 */
function revealOnScroll() {
  if (!("IntersectionObserver" in window)) return;
  const targets = [
    ...document.querySelectorAll<HTMLElement>("[data-reveal]"),
  ].filter((el) => el.getBoundingClientRect().top > window.innerHeight);

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-reveal", "shown");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  for (const el of targets) {
    el.setAttribute("data-reveal", "armed");
    observer.observe(el);
  }
}

const deck = document.querySelector<HTMLElement>("[data-practice-deck]");
if (deck) practiceDeck(deck);
revealOnScroll();
