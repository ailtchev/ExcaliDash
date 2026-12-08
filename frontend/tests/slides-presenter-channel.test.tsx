import { describe, expect, it } from "vitest";
import {
  channelName,
  parseToShowMessage,
  parseToViewMessage,
  presenterViewUrl,
  type PresenterState,
} from "../src/pages/editor/slides/presenterChannel";

const state: PresenterState = {
  index: 1,
  total: 4,
  black: false,
  laser: true,
  audienceFullscreen: true,
  langCode: "en",
  timer: { startedAt: 1000, pausedAt: null, pausedTotal: 0 },
  current: { key: "a|1", title: "Slide 2", notes: "Say hello" },
  next: null,
};

describe("presenter channel messages", () => {
  it("round-trips state through structured clone", () => {
    expect(
      parseToViewMessage(structuredClone({ type: "state", state })),
    ).toEqual({ type: "state", state });
  });

  it("rejects malformed state", () => {
    expect(
      parseToViewMessage({ type: "state", state: { ...state, index: "1" } }),
    ).toBeNull();
    expect(
      parseToViewMessage({
        type: "state",
        state: { ...state, timer: { startedAt: 1 } },
      }),
    ).toBeNull();
    expect(
      parseToViewMessage({
        type: "state",
        state: { ...state, current: { key: "a" } },
      }),
    ).toBeNull();
    expect(parseToViewMessage(null)).toBeNull();
    expect(parseToViewMessage("ended")).toBeNull();
  });

  it("accepts only image data URLs", () => {
    expect(
      parseToViewMessage({
        type: "image",
        key: "k",
        dataUrl: "data:image/png;base64,AA",
      }),
    ).toEqual({ type: "image", key: "k", dataUrl: "data:image/png;base64,AA" });
    expect(
      parseToViewMessage({ type: "image", key: "k", dataUrl: null }),
    ).toEqual({ type: "image", key: "k", dataUrl: null });
    expect(
      parseToViewMessage({
        type: "image",
        key: "k",
        dataUrl: "javascript:alert(1)",
      }),
    ).toBeNull();
    expect(
      parseToViewMessage({
        type: "image",
        key: "k",
        dataUrl: "https://x/y.png",
      }),
    ).toBeNull();
  });

  it("parses messages from the presenter view", () => {
    expect(parseToShowMessage({ type: "hello" })).toEqual({ type: "hello" });
    expect(parseToShowMessage({ type: "bye" })).toEqual({ type: "bye" });
    expect(parseToShowMessage({ type: "command", command: "next" })).toEqual({
      type: "command",
      command: "next",
    });
    expect(
      parseToShowMessage({ type: "command", command: "rm -rf" }),
    ).toBeNull();
    expect(parseToShowMessage({ type: "ended" })).toBeNull();
    expect(parseToViewMessage({ type: "ended" })).toEqual({ type: "ended" });
  });

  it("accepts laser positions only as slide fractions", () => {
    expect(
      parseToShowMessage({ type: "laser", point: { x: 0.2, y: 0.8 } }),
    ).toEqual({
      type: "laser",
      point: { x: 0.2, y: 0.8 },
    });
    expect(parseToShowMessage({ type: "laser", point: null })).toEqual({
      type: "laser",
      point: null,
    });
    expect(
      parseToShowMessage({ type: "laser", point: { x: 2, y: 0 } }),
    ).toBeNull();
    expect(parseToShowMessage({ type: "laser" })).toBeNull();
    expect(
      parseToShowMessage({ type: "command", command: "laserToggle" }),
    ).toEqual({
      type: "command",
      command: "laserToggle",
    });
    expect(
      parseToViewMessage({ type: "state", state: { ...state, laser: "yes" } }),
    ).toBeNull();
  });

  it("builds a per-session channel and URL", () => {
    expect(channelName("abc")).toBe("excalidash-slides-presenter:abc");
    expect(presenterViewUrl("a b")).toBe("/presenter-view?session=a%20b");
  });
});
