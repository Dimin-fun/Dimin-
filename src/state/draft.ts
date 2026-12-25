import { create } from "zustand";

// Local to this browser tab. Deliberately excluded from URLs and persistent storage.
type Draft = { question: string; setQuestion: (question: string) => void };
export const useDraft = create<Draft>((set) => ({
  question: "",
  setQuestion: (question) => set({ question }),
}));
