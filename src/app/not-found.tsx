import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper p-6 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate">
        Page not found
      </p>
      <h1 className="font-display text-2xl font-semibold">
        That URL is not a screen in Aether
      </h1>
      <p className="max-w-md text-sm text-slate">
        Use the numbered steps or open a dossier from Home. Demo resets also
        remove temporary dossiers created during tests.
      </p>
      <div className="flex flex-wrap justify-center gap-3 text-sm">
        <Link href="/" className="text-accent hover:underline">
          Home
        </Link>
        <Link href="/programs/new" className="text-accent hover:underline">
          Start a dossier
        </Link>
        <Link href="/sops" className="text-accent hover:underline">
          Company SOPs
        </Link>
        <Link
          href="/programs/prg-nx-401"
          className="text-accent hover:underline"
        >
          Open NX-401
        </Link>
      </div>
    </div>
  );
}
