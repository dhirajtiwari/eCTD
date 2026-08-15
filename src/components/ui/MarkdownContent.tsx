"use client";

import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export function MarkdownContent({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "draft-md text-[14px] leading-[1.75] text-ink",
        "[&_h2]:font-display [&_h2]:text-base [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:mt-3 [&_h2]:mb-2 first:[&_h2]:mt-0",
        "[&_h3]:font-display [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5",
        "[&_p]:mb-2.5 last:[&_p]:mb-0",
        "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1",
        "[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1",
        "[&_li]:leading-relaxed",
        "[&_strong]:font-semibold [&_strong]:text-ink",
        "[&_em]:italic [&_em]:text-slate",
        "[&_code]:font-mono [&_code]:text-[12px] [&_code]:bg-surface-2 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded",
        "[&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-slate [&_blockquote]:italic",
        className
      )}
    >
      <ReactMarkdown>{content}</ReactMarkdown>
    </div>
  );
}
