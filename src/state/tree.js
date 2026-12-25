import { create } from "zustand";

/** @type {import("zustand").UseBoundStore<import("zustand").StoreApi<{paused:boolean,toggle:()=>void}>>} */
export const useTreeMotion = create((set) => ({
  paused: false,
  toggle: () => set((/** @type {{paused:boolean}} */ state) => ({ paused: !state.paused })),
}));
