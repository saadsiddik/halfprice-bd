/**
 * next/image loader: our own uploads (/api/files/…) get a ?w= width so phones download a small copy;
 * anything else is served as is. Private files are always rendered with `unoptimized`.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  return src.startsWith("/api/files/") ? `${src}?w=${width}` : src;
}
