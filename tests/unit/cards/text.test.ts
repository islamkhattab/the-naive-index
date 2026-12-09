import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { collectText } from "@/cards/text";

function Label({ word }: { word: string }) {
  return createElement("span", null, "[", word, "]");
}

describe("collectText", () => {
  it("collects strings and numbers from nested elements and components", () => {
    const tree = createElement("div", null, "a", createElement("p", null, 7, createElement(Label, { word: "BEAR" })), [
      createElement("i", { key: 1 }, "x"),
      null,
      false,
    ]);
    expect(collectText(tree)).toEqual(["a", "7", "[", "BEAR", "]", "x"]);
  });
  it("ignores SVG attributes (only children count)", () => {
    expect(collectText(createElement("svg", { "aria-label": "hidden" }, createElement("path", { d: "M0" })))).toEqual([]);
  });
});
