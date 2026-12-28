import type {
  LinksFunction,
  LoaderFunction,
  MetaFunction,
} from "@remix-run/node";
import { json } from "@remix-run/node";
import {
  Links,
  LiveReload,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useCatch,
} from "@remix-run/react";
import type { ReactNode } from "react";

import tailwindStylesheetUrl from "./styles/tailwind.css";
import { getUser } from "./session.server";

export const links: LinksFunction = () => {
  return [
    { rel: "stylesheet", href: tailwindStylesheetUrl },
    { rel: "icon", href: "/favicon.ico" },
  ];
};

export const meta: MetaFunction = () => ({
  charset: "utf-8",
  title: "Kitten Critic",
  description: "Hot or not for photos of kittens",
  viewport: "width=device-width,initial-scale=1",
  "twitter:card": "summary",
  "twitter:title": "Kitten Critic",
  "twitter:description": "Hot or not for photos of kittens",
  "twitter:image": "https://kittencritic.com/images/kittens.jpg",
});

type LoaderData = {
  user: Awaited<ReturnType<typeof getUser>>;
};

export const loader: LoaderFunction = async ({ request }) => {
  return json<LoaderData>({
    user: await getUser(request),
  });
};

function Document({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        {/* Before <Meta />, which also emits a title: browsers use the first. */}
        {title ? <title>{title}</title> : null}
        <Meta />
        <Links />
      </head>
      <body className="h-full">
        {children}
        <ScrollRestoration />
        <Scripts />
        <LiveReload />
      </body>
    </html>
  );
}

function ErrorMessage({
  heading,
  status,
}: {
  heading: string;
  status?: number;
}) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-8 text-center">
      {status ? <p className="text-sm text-gray-500">{status}</p> : null}
      <h1 className="text-3xl font-bold">{heading}</h1>
      {/* A plain link, so leaving an error page always does a full page load. */}
      <a href="/" className="mt-6 text-blue-700 underline">
        Back to Kitten Critic
      </a>
    </main>
  );
}

export default function App() {
  return (
    <Document>
      <Outlet />
    </Document>
  );
}

// These boundaries also render when the root loader fails, so nothing in them
// may depend on root loader data.
export function CatchBoundary() {
  const { status } = useCatch();
  const heading = status === 404 ? "Page not found" : "Something went wrong";

  return (
    <Document title={`${heading} | Kitten Critic`}>
      <ErrorMessage heading={heading} status={status} />
    </Document>
  );
}

export function ErrorBoundary({ error }: { error: Error }) {
  console.error(error);

  return (
    <Document title="Something went wrong | Kitten Critic">
      <ErrorMessage heading="Something went wrong" />
    </Document>
  );
}
