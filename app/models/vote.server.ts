import type { User, Vote } from "@prisma/client";

import { prisma } from "~/db.server";

export type { Vote } from "@prisma/client";

const MAX_TITLE_LENGTH = 200;

export function getVoteListItemsForUser({ userId }: { userId: User["id"] }) {
  return prisma.vote.findMany({
    where: { userId },
    select: { id: true, url: true },
    orderBy: { updatedAt: "desc" },
  });
}

export function getLeaderboardKittens() {
  return prisma.vote.groupBy({
    by: ["url"],
    where: {
      up: true,
      // Rough prefilter so legacy non-Imgur rows don't use up the 50 spots.
      // Callers must still check each URL with isAllowedKittenUrl.
      url: { contains: "imgur.com/" },
    },
    _count: {
      up: true,
    },
    _max: {
      title: true,
    },
    orderBy: {
      _count: {
        up: "desc",
      },
    },
    take: 50,
  });
}

/**
 * Records a user's vote on a kitten. Voting on the same URL again changes the
 * existing vote rather than adding another one.
 */
export async function createVote({
  url,
  userId,
  up,
  title,
}: Pick<Vote, "url" | "up" | "title"> & {
  userId: User["id"];
}) {
  const savedTitle = title.trim().slice(0, MAX_TITLE_LENGTH);

  const { count } = await prisma.vote.updateMany({
    where: { userId, url },
    // Don't wipe a title we already have
    data: { up, title: savedTitle || undefined },
  });
  if (count > 0) return;

  await prisma.vote.create({
    data: {
      url,
      up,
      title: savedTitle,
      user: {
        connect: {
          id: userId,
        },
      },
    },
  });
}
