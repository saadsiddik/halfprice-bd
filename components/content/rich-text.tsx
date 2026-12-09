import { Fragment, type ReactNode } from "react";

/**
 * Tiny, safe formatter for CMS text (no HTML is ever injected):
 *   ## Heading   ### Small heading   - list item   1. numbered item
 *   **bold**   [link text](/path or https://…)   blank line = new paragraph
 */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(((?:\/(?!\/)|https:\/\/|mailto:|tel:)[^)\s]*)\)/g;
  let last = 0, i = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={`${key}-${i++}`}>{m[1]}</strong>);
    else {
      const ext = m[3].startsWith("https://");
      out.push(<a key={`${key}-${i++}`} href={m[3]} className="font-semibold text-sky underline" {...(ext ? { target: "_blank", rel: "noreferrer nofollow" } : {})}>{m[2]}</a>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function RichText({ text }: { text: string }) {
  // a heading line is always its own block, even with no blank line after it
  const blocks = text.replace(/\r\n/g, "\n").replace(/^(#{2,3} .*)$/gm, "\n$1\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-4 leading-relaxed">
      {blocks.map((b, bi) => {
        const lines = b.split("\n");
        if (b.startsWith("### ")) return <h3 key={bi} className="pt-2 font-display text-lg font-extrabold">{inline(b.slice(4), `h${bi}`)}</h3>;
        if (b.startsWith("## ")) return <h2 key={bi} className="pt-4 font-display text-2xl font-extrabold">{inline(b.slice(3), `h${bi}`)}</h2>;
        if (lines.every((l) => /^[-*] /.test(l))) return <ul key={bi} className="list-disc space-y-1 pl-6">{lines.map((l, li) => <li key={li}>{inline(l.slice(2), `${bi}-${li}`)}</li>)}</ul>;
        if (lines.every((l) => /^\d+[.)] /.test(l))) return <ol key={bi} className="list-decimal space-y-1 pl-6">{lines.map((l, li) => <li key={li}>{inline(l.replace(/^\d+[.)] /, ""), `${bi}-${li}`)}</li>)}</ol>;
        return <p key={bi}>{lines.map((l, li) => <Fragment key={li}>{li > 0 && <br />}{inline(l, `${bi}-${li}`)}</Fragment>)}</p>;
      })}
    </div>
  );
}
