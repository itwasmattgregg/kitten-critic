import type { LoaderFunction, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";

import { AppHeader } from "~/components/app-header";
import { isAllowedKittenUrl, isVideoUrl } from "~/media";
import { getLeaderboardKittens } from "~/models/vote.server";
import { requireUserId } from "~/session.server";

type LoaderData = {
  url: string;
  title: string;
  upvotes: number;
}[];

export const meta: MetaFunction = () => ({
  title: "Leaderboard | Kitten Critic",
});

export const loader: LoaderFunction = async ({ request }) => {
  await requireUserId(request);

  // Remix sends the message and stack of thrown errors to the browser, so log
  // the real one here and throw a plain response instead.
  const kittens = await getLeaderboardKittens().catch((error) => {
    console.error("Failed to load the leaderboard", error);
    throw new Response("Couldn't load the leaderboard", { status: 500 });
  });

  return json<LoaderData>(
    kittens
      .filter((kitten) => isAllowedKittenUrl(kitten.url))
      .map((kitten) => ({
        url: kitten.url,
        title: kitten._max.title || "Kitten",
        upvotes: kitten._count.up,
      }))
  );
};

// React doesn't server-render the `muted` attribute, and browsers refuse to
// autoplay a video with sound, so make sure it's muted and playing.
function playMuted(video: HTMLVideoElement | null) {
  if (!video) return;
  video.muted = true;
  video.play().catch(() => {});
}

export default function LeaderboardPage() {
  const kittens = useLoaderData() as LoaderData;

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="flex-1 bg-white">
        <h1 className="p-4 text-2xl font-bold">Leaderboard</h1>

        {kittens.length === 0 ? (
          <p className="p-4 text-center">
            No votes yet —{" "}
            <Link to="/kittens" className="text-blue-700 underline">
              go rate some kittens
            </Link>
          </p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {kittens.map((kitten) => (
              <li key={kitten.url} className="relative aspect-square">
                {isVideoUrl(kitten.url) ? (
                  <video
                    ref={playMuted}
                    src={kitten.url}
                    aria-label={kitten.title}
                    autoPlay
                    muted
                    loop
                    controls
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={kitten.url}
                    alt={kitten.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
                <p className="absolute top-4 left-4 rounded-md bg-white p-2 shadow-md">
                  <span aria-hidden="true">{kitten.upvotes}👍</span>
                  <span className="sr-only">
                    {kitten.upvotes}{" "}
                    {kitten.upvotes === 1 ? "upvote" : "upvotes"}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

function LoadError() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="flex-1 bg-white p-4 text-center">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-4">
          We couldn't load the leaderboard.{" "}
          <Link
            to="/leaderboard"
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

export function CatchBoundary() {
  return <LoadError />;
}

export function ErrorBoundary({ error }: { error: Error }) {
  console.error(error);

  return <LoadError />;
}
