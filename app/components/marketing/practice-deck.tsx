import * as React from "react";

type Verdict = "yes" | "no";

type Exhibit = {
  id: string;
  letter: string;
  caption: string;
  alt: string;
};

// Three crops of the project's own hero photo (public/images/kittens.jpg).
const EXHIBITS: Exhibit[] = [
  {
    id: "kitten-b",
    letter: "A",
    caption: "Maintains eye contact. Unnerving.",
    alt: "A tabby kitten stalking through grass, staring straight at the camera",
  },
  {
    id: "kitten-a",
    letter: "B",
    caption: "Pretends not to have seen you.",
    alt: "A fluffy tabby kitten walking through grass, looking off to one side",
  },
  {
    id: "kitten-c",
    letter: "C",
    caption: "Low to the ground, high in confidence.",
    alt: "A tabby kitten crouched low in the grass, nose down",
  },
];

const SWIPE_THRESHOLD = 90;

/**
 * A three-card practice round that works the way the real voting screen does:
 * drag a card right for yes, left for no, or use the buttons. Nothing is sent
 * anywhere; it only exists to show the mechanic.
 */
export function PracticeDeck() {
  const [verdicts, setVerdicts] = React.useState<Verdict[]>([]);
  const [drag, setDrag] = React.useState<{ dx: number; active: boolean }>({
    dx: 0,
    active: false,
  });
  const startX = React.useRef(0);
  const againRef = React.useRef<HTMLButtonElement>(null);
  const focusAgain = React.useRef(false);

  const current = verdicts.length;
  const done = current >= EXHIBITS.length;
  const yesCount = verdicts.filter((v) => v === "yes").length;
  const noCount = verdicts.length - yesCount;

  React.useEffect(() => {
    if (done && focusAgain.current) {
      focusAgain.current = false;
      againRef.current?.focus();
    }
  }, [done]);

  function rule(verdict: Verdict, fromKeyboard = false) {
    if (done) return;
    if (fromKeyboard && current === EXHIBITS.length - 1) {
      // the buttons are about to be replaced; keep keyboard focus in the deck
      focusAgain.current = true;
    }
    setDrag({ dx: 0, active: false });
    setVerdicts((v) => [...v, verdict]);
  }

  function onPointerDown(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    startX.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ dx: 0, active: true });
  }
  function onPointerMove(event: React.PointerEvent<HTMLElement>) {
    if (!drag.active) return;
    setDrag({ dx: event.clientX - startX.current, active: true });
  }
  function onPointerEnd() {
    if (!drag.active) return;
    if (drag.dx >= SWIPE_THRESHOLD) rule("yes");
    else if (drag.dx <= -SWIPE_THRESHOLD) rule("no");
    else setDrag({ dx: 0, active: false });
  }

  const status = done
    ? `Practice round over: ${yesCount} yes, ${noCount} no.`
    : current > 0
    ? `Exhibit ${EXHIBITS[current - 1].letter}: ${verdicts[current - 1]}. ${
        EXHIBITS.length - current
      } to go.`
    : "";

  return (
    <div className="kc-deck">
      <p className="kc-deck-tag kc-label">
        <span>Practice round</span>
        <span aria-hidden="true">
          {Math.min(current + 1, EXHIBITS.length)} / {EXHIBITS.length}
        </span>
      </p>

      <div className="kc-stack">
        {done ? (
          <div className="kc-done">
            <p className="kc-display">Docket cleared.</p>
            <p>
              {yesCount} yes, {noCount} no. The real kittens are inside, and
              there are rather more of them.
            </p>
            <button
              ref={againRef}
              type="button"
              className="kc-btn kc-btn-ghost"
              onClick={() => setVerdicts([])}
            >
              Deal again
            </button>
          </div>
        ) : null}

        {EXHIBITS.map((exhibit, index) => {
          const pos = index - current;
          const isTop = pos === 0;
          const gone = pos < 0;
          const dx = isTop ? drag.dx : 0;
          const pull = Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1);
          const style =
            isTop && drag.active
              ? ({
                  "--tx": `${dx}px`,
                  "--rot": `${dx / 16 - 2}deg`,
                  "--stamp-yes": dx > 0 ? pull : 0,
                  "--stamp-no": dx < 0 ? pull : 0,
                } as React.CSSProperties)
              : undefined;

          return (
            <figure
              key={exhibit.id}
              className="kc-card"
              data-pos={gone ? "gone" : pos}
              data-verdict={gone ? verdicts[index] : undefined}
              data-dragging={isTop && drag.active ? "true" : undefined}
              aria-hidden={isTop ? undefined : true}
              style={style}
              onPointerDown={isTop ? onPointerDown : undefined}
              onPointerMove={isTop ? onPointerMove : undefined}
              onPointerUp={isTop ? onPointerEnd : undefined}
              onPointerCancel={isTop ? onPointerEnd : undefined}
            >
              <picture>
                <source
                  type="image/webp"
                  srcSet={`/images/landing/${exhibit.id}-320.webp 320w, /images/landing/${exhibit.id}-600.webp 600w`}
                  sizes="(min-width: 64rem) 364px, min(86vw, 316px)"
                />
                <img
                  src={`/images/landing/${exhibit.id}-600.jpg`}
                  srcSet={`/images/landing/${exhibit.id}-320.jpg 320w, /images/landing/${exhibit.id}-600.jpg 600w`}
                  sizes="(min-width: 64rem) 364px, min(86vw, 316px)"
                  width={600}
                  height={750}
                  alt={exhibit.alt}
                  draggable={false}
                  decoding="async"
                />
              </picture>
              <figcaption>
                <span className="kc-label">Exhibit {exhibit.letter}</span>
                <span>{exhibit.caption}</span>
              </figcaption>
              <span className="kc-stamp kc-stamp-yes" aria-hidden="true">
                Yes
              </span>
              <span className="kc-stamp kc-stamp-no" aria-hidden="true">
                No
              </span>
            </figure>
          );
        })}
      </div>

      {done ? null : (
        <div className="kc-deck-controls">
          <button
            type="button"
            className="kc-verdict-btn kc-verdict-no"
            aria-label={`No to exhibit ${EXHIBITS[current].letter}`}
            onClick={(event) => rule("no", event.detail === 0)}
          >
            No
          </button>
          <p className="kc-tally kc-label" aria-hidden="true">
            {yesCount} yes · {noCount} no
          </p>
          <button
            type="button"
            className="kc-verdict-btn kc-verdict-yes"
            aria-label={`Yes to exhibit ${EXHIBITS[current].letter}`}
            onClick={(event) => rule("yes", event.detail === 0)}
          >
            Yes
          </button>
        </div>
      )}

      <p className="kc-deck-note">
        Drag a photo left or right, or use the buttons. This round is just for
        practice: nothing is recorded.
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
