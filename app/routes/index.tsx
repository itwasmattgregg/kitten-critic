import type { LinksFunction, MetaFunction } from "@remix-run/node";
import { Link } from "@remix-run/react";
import * as React from "react";

import { PracticeDeck } from "~/components/marketing/practice-deck";
import marketingStylesheetUrl from "~/styles/marketing.css";
import { useOptionalUser } from "~/utils";

const DESCRIPTION =
  "Hot or not for photos of kittens. One kitten at a time: drag right for yes, left for no, and see which ones make the leaderboard.";

export const links: LinksFunction = () => [
  {
    rel: "preload",
    href: "/fonts/fraunces-latin-opsz-normal.woff2",
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  },
  {
    rel: "preload",
    href: "/fonts/fraunces-latin-opsz-italic.woff2",
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  },
  { rel: "stylesheet", href: marketingStylesheetUrl },
];

// Merged with the root meta (title and twitter:* tags are unchanged there).
export const meta: MetaFunction = () => ({
  description: DESCRIPTION,
  "og:type": "website",
  "og:site_name": "Kitten Critic",
  "og:title": "Kitten Critic",
  "og:description": "Hot or not for photos of kittens",
  "og:image": "https://kittencritic.com/images/kittens.jpg",
});

const TICKER = [
  "One kitten at a time",
  "Yes or no",
  "No stars",
  "No decimals",
  "No comment section",
  "This week's kittens",
  "Photos and videos",
  "A leaderboard for the top fifty",
];

/**
 * Fade sections in as they scroll into view. Elements are only hidden once
 * this effect has run, so the page is complete without JavaScript, and the
 * CSS only animates when the visitor hasn't asked for reduced motion.
 */
function useReveal(ref: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const targets = Array.from(
      root.querySelectorAll<HTMLElement>("[data-reveal]")
    ).filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    if (targets.length === 0) return;

    targets.forEach((el) => el.setAttribute("data-reveal", "armed"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-reveal", "shown");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px" }
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ref]);
}

export default function Index() {
  const user = useOptionalUser();
  const pageRef = React.useRef<HTMLDivElement>(null);
  useReveal(pageRef);

  return (
    <div className="kc" ref={pageRef}>
      <a className="kc-skip" href="#main">
        Skip to content
      </a>

      <header className="kc-masthead kc-wrap">
        <div className="kc-masthead-row">
          <Link to="/" className="kc-brand" aria-label="Kitten Critic, home">
            <img src="/kitten.ico" alt="" width={32} height={32} />
            Kitten Critic
          </Link>
          <nav className="kc-nav" aria-label="Main">
            <a className="kc-nav-link" href="#method">
              The method
            </a>
            <a className="kc-nav-link" href="#scale">
              The rating scale
            </a>
            {user ? (
              <Link to="/kittens" className="kc-btn kc-btn-solid kc-btn-small">
                Resume judging
              </Link>
            ) : (
              <Link to="/join" className="kc-btn kc-btn-solid kc-btn-small">
                Start judging
              </Link>
            )}
          </nav>
        </div>
        <div className="kc-rules" aria-hidden="true" />
        <p className="kc-dateline kc-label">
          <span>Est. 2022</span>
          <span>Kittens reviewed without fear or favour</span>
        </p>
      </header>

      <main id="main">
        <section className="kc-hero kc-wrap">
          <div>
            <p className="kc-kicker kc-label">Hot or not, for kittens</p>
            <h1 className="kc-h1 kc-display">
              <span className="sr-only">Kitten Critic: </span>
              <span className="kc-line">Somebody</span>{" "}
              <span className="kc-line">
                has to <em>judge</em>
              </span>{" "}
              <span className="kc-line">the kittens.</span>
            </h1>
            <p className="kc-lede">
              Kitten Critic shows you one kitten at a time and asks a single
              question. <strong>Yes, or no?</strong> Drag the photo right if
              it&rsquo;s a yes and left if it isn&rsquo;t. That is the entire
              job, and you are already qualified.
            </p>
            <div className="kc-cta-row">
              {user ? (
                <Link to="/kittens" className="kc-btn kc-btn-solid">
                  Vote on kittens
                  <span className="kc-arrow" aria-hidden="true">
                    &rarr;
                  </span>
                </Link>
              ) : (
                <>
                  <Link to="/join" className="kc-btn kc-btn-solid">
                    Sign up
                    <span className="kc-arrow" aria-hidden="true">
                      &rarr;
                    </span>
                  </Link>
                  <Link to="/login" className="kc-btn kc-btn-ghost">
                    Log in
                  </Link>
                </>
              )}
            </div>
          </div>

          <PracticeDeck />
        </section>

        <div className="kc-ticker" aria-label="Kitten Critic in brief">
          <div className="kc-ticker-track">
            <ul>
              {TICKER.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <ul aria-hidden="true">
              {TICKER.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <section id="method" className="kc-section kc-wrap">
          <div className="kc-method-head" data-reveal>
            <div>
              <p className="kc-label">The method</p>
              <h2 className="kc-h2 kc-display">
                Rigorous. <em>Mostly.</em>
              </h2>
            </div>
            <p>
              Three steps, and one of them is looking at a kitten. The whole
              review process fits on a napkin.
            </p>
          </div>

          <ol className="kc-steps">
            <li className="kc-step" data-reveal>
              <span className="kc-step-num" aria-hidden="true">
                1
              </span>
              <div>
                <h3>A kitten appears.</h3>
                <p>
                  Photos and short videos from this week&rsquo;s r/kittens posts
                  on Imgur, served one at a time so each gets your full
                  attention.
                </p>
              </div>
            </li>
            <li
              className="kc-step"
              data-reveal
              style={{ "--reveal-delay": "0.08s" } as React.CSSProperties}
            >
              <span className="kc-step-num" aria-hidden="true">
                2
              </span>
              <div>
                <h3>You hand down a verdict.</h3>
                <p>
                  Drag the card right for yes or left for no, the way
                  you&rsquo;d swipe on a dating app. Prefer to judge at
                  arm&rsquo;s length? There are buttons for that.
                </p>
              </div>
            </li>
            <li
              className="kc-step"
              data-reveal
              style={{ "--reveal-delay": "0.16s" } as React.CSSProperties}
            >
              <span className="kc-step-num" aria-hidden="true">
                3
              </span>
              <div>
                <h3>It goes on the record.</h3>
                <p>
                  Votes from every critic are tallied on a leaderboard of the
                  top fifty kittens. Kittens you&rsquo;ve already ruled on
                  don&rsquo;t come back for a retrial.
                </p>
              </div>
            </li>
          </ol>
        </section>

        <section id="scale" className="kc-scale kc-on-ink">
          <div className="kc-section kc-wrap">
            <div data-reveal>
              <p className="kc-label kc-eyebrow">The rating scale</p>
              <h2 className="kc-h2 kc-display" style={{ marginTop: "0.5rem" }}>
                Two ratings. <em>That&rsquo;s the scale.</em>
              </h2>
              <p className="kc-scale-intro">
                Other critics hide behind stars and decimal points. Ours commit.
              </p>
            </div>

            <div className="kc-verdicts">
              <div className="kc-verdict" data-reveal>
                <p className="kc-verdict-word kc-verdict-word-yes">Yes.</p>
                <p className="kc-verdict-desc">
                  Drag right, or tap the heart. Reserved for kittens of
                  distinction, which in practice is quite a lot of them.
                </p>
              </div>
              <div
                className="kc-verdict"
                data-reveal
                style={{ "--reveal-delay": "0.1s" } as React.CSSProperties}
              >
                <p className="kc-verdict-word kc-verdict-word-no">No.</p>
                <p className="kc-verdict-desc">
                  Drag left, or tap the &times;. It&rsquo;s nothing personal,
                  and the kitten will never find out.
                </p>
              </div>
            </div>

            <ul className="kc-absent kc-label" aria-label="Not on the scale">
              <li>Stars</li>
              <li>Scores out of ten</li>
              <li>Maybe</li>
              <li>It depends</li>
            </ul>
          </div>
        </section>

        <section className="kc-close" aria-labelledby="close-heading">
          <img
            className="kc-close-cat"
            src="/kitten.ico"
            alt=""
            width={320}
            height={320}
            loading="lazy"
          />
          <div className="kc-close-inner kc-wrap" data-reveal>
            <h2 id="close-heading" className="kc-display">
              The kittens
              <br />
              are <em>waiting.</em>
            </h2>
            <div className="kc-close-side">
              <p>
                There is a fresh batch every week and somebody has to get
                through it.
              </p>
              {user ? (
                <Link to="/kittens" className="kc-btn kc-btn-on-marker">
                  Resume judging
                  <span className="kc-arrow" aria-hidden="true">
                    &rarr;
                  </span>
                </Link>
              ) : (
                <Link to="/join" className="kc-btn kc-btn-on-marker">
                  Start judging
                  <span className="kc-arrow" aria-hidden="true">
                    &rarr;
                  </span>
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="kc-footer kc-on-ink">
        <div className="kc-footer-inner kc-wrap">
          <p>
            Kitten Critic. Kittens courtesy of the people who post to r/kittens
            on Imgur.
          </p>
          <ul>
            <li>
              <a href="#method">The method</a>
            </li>
            <li>
              <Link to="/leaderboard">Leaderboard</Link>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
