const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const ROOT_TAG_RE = /<svg\b[^>]*>/i;

export function svgDataUri(svg: string): string {
  let doc = svg.trim();
  const root = ROOT_TAG_RE.exec(doc);
  if (root) {
    const missing: string[] = [];
    if (!/\sxmlns\s*=/.test(root[0])) missing.push(`xmlns="${SVG_NS}"`);
    if (/\bxlink:/.test(doc) && !/\sxmlns:xlink\s*=/.test(root[0])) missing.push(`xmlns:xlink="${XLINK_NS}"`);
    if (missing.length > 0) {
      const at = root.index + "<svg".length;
      doc = `${doc.slice(0, at)} ${missing.join(" ")}${doc.slice(at)}`;
    }
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(doc)}`;
}
