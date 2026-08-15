"use client";

import { useRef, useState } from "react";
import { readUploadFile } from "@/lib/read-upload";
import { Button } from "./Button";
import { Paperclip } from "lucide-react";

export function FileTextInput({
  onLoaded,
  accept = ".txt,.md,.csv,.json,.xml,.pdf",
}: {
  onLoaded: (result: {
    title: string;
    body: string;
    fileName: string;
    extracted: boolean;
  }) => void;
  accept?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const result = await readUploadFile(file);
          setLabel(result.fileName);
          onLoaded(result);
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => ref.current?.click()}
      >
        <Paperclip className="h-3.5 w-3.5" />
        Choose file
      </Button>
      {label && (
        <span className="truncate font-mono text-[10px] text-slate">{label}</span>
      )}
    </div>
  );
}
