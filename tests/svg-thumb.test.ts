import { describe, expect, it } from "vitest";

import { svgDataUri } from "@/modules/community/svg-thumb";

function decode(uri: string): string {
  const prefix = "data:image/svg+xml;charset=utf-8,";
  expect(uri.startsWith(prefix)).toBe(true);
  return decodeURIComponent(uri.slice(prefix.length));
}

describe("svgDataUri", () => {
  it("adds the SVG namespace when the model omitted it", () => {
    expect(decode(svgDataUri('<svg viewBox="0 0 1 1"></svg>'))).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>',
    );
  });

  it("keeps an existing namespace and declares xlink when used", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><use xlink:href="#a"/></svg>';
    expect(decode(svgDataUri(svg))).toBe(
      '<svg xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg"><use xlink:href="#a"/></svg>',
    );
  });

  it("leaves a prolog in place and encodes characters that would break the URI", () => {
    const svg = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"><text>#&%</text></svg>';
    const uri = svgDataUri(svg);
    expect(uri).not.toContain("#");
    expect(decode(uri)).toBe(svg);
  });
});
