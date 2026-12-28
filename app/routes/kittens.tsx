import type {
  ActionFunction,
  LoaderFunction,
  MetaFunction,
} from "@remix-run/node";
import { json } from "@remix-run/node";
import type { ShouldReloadFunction } from "@remix-run/react";
import { Link, useFetcher, useLoaderData } from "@remix-run/react";
import { useEffect, useState } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";

import { AppHeader } from "~/components/app-header";
import type { Kitten } from "~/imgur.server";
import { getUnvotedKittens } from "~/imgur.server";
import { isAllowedKittenUrl, isVideoUrl } from "~/media";
import { createVote, getVoteListItemsForUser } from "~/models/vote.server";
import { requireUserId } from "~/session.server";

type LoaderData = {
  images: Kitten[];
  failed: boolean;
};

type ActionData = {
  ok?: boolean;
  errors?: {
    url?: string;
    vote?: string;
  };
};

type Ballot = {
  url: string;
  title: string;
  up: "up" | "down";
  kittensLeft: string;
};

export const meta: MetaFunction = () => ({
  title: "Vote | Kitten Critic",
});

export const loader: LoaderFunction = async ({ request }) => {
  const userId = await requireUserId(request);

  try {
    const votes = await getVoteListItemsForUser({ userId });
    const votedUrls = new Set(votes.map((vote) => vote.url));
    const images = await getUnvotedKittens(votedUrls);
    return json<LoaderData>({ images, failed: false });
  } catch (error) {
    console.error("Failed to load kittens", error);
    return json<LoaderData>({ images: [], failed: true });
  }
};

export const unstable_shouldReload: ShouldReloadFunction = ({ submission }) => {
  // Only fetch more kittens once the last one of the batch has been voted on
  return submission?.formData.get("kittensLeft") === "1";
};

export const action: ActionFunction = async ({ request }) => {
  const userId = await requireUserId(request);

  const formData = await request.formData();
  const url = formData.get("url");
  const up = formData.get("up");
  const title = formData.get("title");

  if (typeof url !== "string" || !url) {
    return json<ActionData>(
      { errors: { url: "Url is required" } },
      { status: 400 }
    );
  }

  if (!isAllowedKittenUrl(url)) {
    return json<ActionData>(
      { errors: { url: "Url must be an Imgur image or video" } },
      { status: 400 }
    );
  }

  try {
    await createVote({
      url,
      up: up === "up",
      title: typeof title === "string" ? title : "",
      userId,
    });
    return json<ActionData>({ ok: true });
  } catch (error) {
    console.error("Failed to save vote", error);
    return json<ActionData>(
      { errors: { vote: "Something went wrong" } },
      { status: 500 }
    );
  }
};

// React doesn't server-render the `muted` attribute, and browsers refuse to
// autoplay a video with sound, so make sure it's muted and playing.
function playMuted(video: HTMLVideoElement | null) {
  if (!video) return;
  video.muted = true;
  video.play().catch(() => {});
}

function KittenCard({
  image,
  onVote,
}: {
  image: Kitten;
  onVote: (up: boolean) => void;
}) {
  const x = useMotionValue(0);
  const xInput = [-100, 0, 100];
  const rotateValue = useTransform(x, [-200, 200], [-20, 20]);
  const color = useTransform(x, xInput, [
    "rgb(211, 9, 225)",
    "rgb(68, 0, 255)",
    "rgb(3, 209, 0)",
  ]);
  const tickPath = useTransform(x, [10, 100], [0, 1]);
  const crossPathA = useTransform(x, [-10, -55], [0, 1]);
  const crossPathB = useTransform(x, [-50, -100], [0, 1]);
  const svgOpacity = useTransform(x, [-100, -10, 10, 100], [1, 0, 0, 1]);

  return (
    <motion.div
      drag="x"
      className="grid h-96 w-full justify-center overflow-hidden rounded-md bg-white p-2 shadow-md"
      dragConstraints={{ left: 0, right: 0 }}
      style={{ x, rotate: rotateValue }}
      onDragEnd={(_, info) => {
        if (info.offset.x >= 200) {
          onVote(true);
        } else if (info.offset.x <= -200) {
          onVote(false);
        }
      }}
    >
      {isVideoUrl(image.link) ? (
        <video
          ref={playMuted}
          src={image.link}
          aria-label={image.title || "Kitten"}
          autoPlay
          muted
          loop
          controls
          playsInline
          className="col-start-1 row-start-1 h-full w-full rounded-md"
        />
      ) : (
        <img
          src={image.link}
          alt={image.title || "Kitten"}
          className="col-start-1 row-start-1 h-full w-full rounded-md object-contain object-center"
          onDragStart={(e) => e.preventDefault()}
        />
      )}
      <motion.svg
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 h-full w-full object-contain object-center"
        viewBox="0 0 50 50"
        style={{ opacity: svgOpacity }}
      >
        <motion.path
          fill="none"
          strokeWidth="2"
          stroke={color}
          d="M 0, 20 a 20, 20 0 1,0 40,0 a 20, 20 0 1,0 -40,0"
          style={{ translateX: 5, translateY: 5 }}
        />
        <motion.path
          fill="none"
          strokeWidth="2"
          stroke={color}
          d="M14,26 L 22,33 L 35,16"
          strokeDasharray="0 1"
          style={{ pathLength: tickPath }}
        />
        <motion.path
          fill="none"
          strokeWidth="2"
          stroke={color}
          d="M17,17 L33,33"
          strokeDasharray="0 1"
          style={{ pathLength: crossPathA }}
        />
        <motion.path
          fill="none"
          strokeWidth="2"
          stroke={color}
          d="M33,17 L17,33"
          strokeDasharray="0 1"
          style={{ pathLength: crossPathB }}
        />
      </motion.svg>
    </motion.div>
  );
}

export default function KittensPage() {
  const data = useLoaderData() as LoaderData;
  const fetcher = useFetcher<ActionData>();
  const [progress, setProgress] = useState({ batch: data, voted: 0 });
  // Votes are sent one at a time: a fetcher drops its pending request when it's
  // given another, and the last vote has to be saved after all the others for
  // the next batch to leave them out.
  const [ballots, setBallots] = useState<Ballot[]>([]);
  const [status, setStatus] = useState("");
  const [voteFailed, setVoteFailed] = useState(false);

  // Start over whenever the loader returns a new batch
  const voted = progress.batch === data ? progress.voted : 0;
  const kittensToVoteOn = data.images.slice(voted);
  const kitten: Kitten | undefined = kittensToVoteOn[0];
  const isLoading = !kitten && (ballots.length > 0 || fetcher.state !== "idle");

  useEffect(() => {
    if (fetcher.type === "done") setVoteFailed(!fetcher.data?.ok);
  }, [fetcher.type, fetcher.data]);

  useEffect(() => {
    if (fetcher.state !== "idle" || ballots.length === 0) return;
    fetcher.submit(ballots[0], { method: "post" });
    setBallots(ballots.slice(1));
  }, [fetcher, ballots]);

  function vote(up: boolean) {
    if (!kitten) return;

    const ballot: Ballot = {
      url: kitten.link,
      title: kitten.title,
      up: up ? "up" : "down",
      kittensLeft: kittensToVoteOn.length.toString(),
    };
    setBallots((ballots) => [...ballots, ballot]);
    setProgress({ batch: data, voted: voted + 1 });
    setStatus(`Voted ${ballot.up}: ${kitten.title || "Kitten"}`);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.repeat || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      // These use the arrow keys themselves
      if (
        event.target instanceof Element &&
        event.target.closest("input, textarea, select, video")
      ) {
        return;
      }
      event.preventDefault();
      vote(event.key === "ArrowRight");
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="flex flex-1 flex-col items-center overflow-x-clip bg-white px-4 py-8">
        <h1 className="sr-only">Rate this kitten</h1>

        <div className="h-96 w-full max-w-sm">
          {kitten ? (
            <KittenCard key={kitten.id} image={kitten} onVote={vote} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-4 rounded-md p-4 text-center shadow-md">
              {isLoading ? (
                <p>Loading more kittens…</p>
              ) : data.failed ? (
                <>
                  <p>Couldn't load kittens right now.</p>
                  <Link
                    to="/kittens"
                    reloadDocument
                    className="text-blue-700 underline"
                  >
                    Try again
                  </Link>
                </>
              ) : (
                <>
                  <p>You've judged every kitten this week.</p>
                  <Link to="/leaderboard" className="text-blue-700 underline">
                    See the leaderboard
                  </Link>
                </>
              )}
            </div>
          )}
        </div>

        <div className="mt-8 flex w-full max-w-sm justify-around">
          <button
            type="button"
            aria-label="Vote down"
            disabled={!kitten}
            className="h-12 w-12 rounded-full bg-gradient-to-br from-red-200 to-white text-red-600 shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-50"
            onClick={() => vote(false)}
          >
            <span aria-hidden="true">𝗫</span>
          </button>
          <button
            type="button"
            aria-label="Vote up"
            disabled={!kitten}
            className="h-12 w-12 rounded-full bg-gradient-to-br from-green-400 to-white shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-50"
            onClick={() => vote(true)}
          >
            <span aria-hidden="true">❤️</span>
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Drag the card, use the buttons, or press{" "}
          <span className="whitespace-nowrap">← / →</span>
        </p>
        <div
          aria-live="polite"
          className="mt-2 w-full max-w-sm break-words text-center text-sm text-slate-600"
        >
          <p>{status}</p>
          {voteFailed ? (
            <p className="text-red-700">
              Sorry, a vote couldn't be saved. That kitten will come back later.
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export function ErrorBoundary({ error }: { error: Error }) {
  console.error(error);

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="flex-1 bg-white p-4 text-center">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-4">
          We couldn't show you any kittens.{" "}
          <Link
            to="/kittens"
            reloadDocument
            className="text-blue-700 underline"
          >
            Try again
          </Link>
        </p>
      </main>
    </div>
  );
}
