import { Form, Link, NavLink } from "@remix-run/react";

import { useOptionalUser } from "~/utils";

const focusRing =
  "rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white";

function navLinkClassName({ isActive }: { isActive: boolean }) {
  return `${focusRing} py-2 underline-offset-4 hover:underline ${
    isActive ? "font-bold underline" : ""
  }`;
}

export function AppHeader() {
  // Also rendered by error boundaries, so don't insist on there being a user
  const user = useOptionalUser();

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-slate-800 p-4 text-white">
      <Link
        to="/kittens"
        className={`${focusRing} text-2xl font-bold sm:text-3xl`}
      >
        Kitten Critic
      </Link>

      {user ? (
        <p className="hidden min-w-0 truncate md:block">{user.email}</p>
      ) : null}

      <div className="flex items-center gap-4">
        <nav aria-label="Main" className="flex items-center gap-4">
          <NavLink to="/kittens" className={navLinkClassName}>
            Vote
          </NavLink>
          <NavLink to="/leaderboard" className={navLinkClassName}>
            Leaderboard
          </NavLink>
        </nav>
        <Form action="/logout" method="post">
          <button
            type="submit"
            className={`${focusRing} bg-slate-600 py-2 px-4 text-blue-100 hover:bg-blue-700 active:bg-blue-800`}
          >
            Logout
          </button>
        </Form>
      </div>
    </header>
  );
}
