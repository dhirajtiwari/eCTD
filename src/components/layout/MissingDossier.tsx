"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useActiveProgram } from "@/lib/program-context";
import { DEFAULT_PROGRAM_ID } from "@/lib/workflow";

export function MissingDossier({
  requestedId,
  detail,
}: {
  requestedId: string;
  detail?: string;
}) {
  const { programs, setProgramId } = useActiveProgram();
  const fallback =
    programs.find((p) => p.id === DEFAULT_PROGRAM_ID) ?? programs[0];

  return (
    <div className="mx-auto max-w-lg space-y-4 p-5">
      <div className="rounded-xl border border-flagged/25 bg-flagged-soft/60 px-4 py-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-flagged">
          Dossier not in this session
        </p>
        <h2 className="mt-1 font-display text-lg font-semibold">
          We can’t open {requestedId}
        </h2>
        <p className="mt-2 text-sm text-slate">
          {detail ??
            "The demo store was reset or this ID was never created here. The numbered steps were pointing at a leftover dossier."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {fallback && (
          <Link
            href={`/programs/${fallback.id}`}
            onClick={() => setProgramId(fallback.id)}
          >
            <Button variant="primary" size="sm">
              Open {fallback.code}
            </Button>
          </Link>
        )}
        <Link href="/programs/new">
          <Button variant="secondary" size="sm">
            Start a new dossier
          </Button>
        </Link>
        <Link href="/">
          <Button variant="ghost" size="sm">
            Back to home
          </Button>
        </Link>
      </div>
      {programs.length > 0 && (
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate">
            Dossiers in this session
          </p>
          <ul className="space-y-1">
            {programs.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/programs/${p.id}`}
                  onClick={() => setProgramId(p.id)}
                  className="font-mono text-sm text-accent hover:underline"
                >
                  {p.code}
                </Link>
                <span className="ml-2 text-xs text-slate">{p.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
