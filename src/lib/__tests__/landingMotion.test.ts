import { afterEach, expect, it, vi } from "vitest";
import { followStages, observeEntrances, stageAt } from "../../components/landing/motion";

afterEach(() => { vi.unstubAllGlobals(); });

it("does nothing without observer support or when motion is reduced", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  expect(observeEntrances([])).toBeUndefined();
  const observer = vi.fn();
  vi.stubGlobal("IntersectionObserver", observer);
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  expect(observeEntrances([])).toBeUndefined();
  expect(observer).not.toHaveBeenCalled();
});

it("reveals once, releases each target and disconnects on cleanup", () => {
  const target = { setAttribute: vi.fn() } as unknown as Element;
  const observe = vi.fn(), unobserve = vi.fn(), disconnect = vi.fn();
  let notify!: (entries: Partial<IntersectionObserverEntry>[]) => void;
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof notify) {
      notify = callback;
      return { observe, unobserve, disconnect };
    }
  });
  const dispose = observeEntrances([target]);
  expect(observe).toHaveBeenCalledWith(target);
  notify([{ target, isIntersecting: false }]);
  expect(target.setAttribute).not.toHaveBeenCalled();
  notify([{ target, isIntersecting: true }]);
  expect(unobserve).toHaveBeenCalledWith(target);
  expect(target.setAttribute).toHaveBeenCalledWith("data-entered", "");
  dispose?.();
  expect(disconnect).toHaveBeenCalledOnce();
});

it("walks five bounded stages in either direction and never schedules when manual", () => {
  expect([150, -150, -350, -550, -750, -1200, 96].map(top => stageAt(top, 1000, 5)))
    .toEqual([0, 1, 2, 3, 4, 4, 0]);
  const select = vi.fn();
  expect(followStages({} as HTMLElement, true, 5, select)).toBeUndefined();
  expect(select).not.toHaveBeenCalled();
});
