import { describe, expect, it } from "vitest";
import raw from "@/data/latest.json";
import { signals as configs } from "@/config/signals.config";
import { Latest } from "@/lib/schema";

const board = Latest.parse(raw);

describe("parody guardrails (SC-003)", () => {
  it("every board signal has a config entry", () => {
    for (const s of board.signals) expect(configs.map((c) => c.id)).toContain(s.id);
  });
  it("no post field contains an @", () => {
    for (const c of configs) {
      for (const v of Object.values(c.post)) expect(String(v), c.id).not.toContain("@");
    }
  });
  it("initials are 2 letters and where is X or Facebook", () => {
    for (const c of configs) {
      expect(c.post.initials, c.id).toMatch(/^\p{L}{2}$/u);
      expect(["X", "Facebook"]).toContain(c.post.where);
    }
  });
  it("posts carry no photo or image field", () => {
    for (const c of configs) {
      expect(Object.keys(c.post).sort()).toEqual(["avatar", "initials", "name", "text", "where"]);
    }
  });
});
