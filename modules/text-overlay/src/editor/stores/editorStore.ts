import { create } from "zustand";
import { persist } from "zustand/middleware";
import { locateErrors } from "@/editor/lib/error-to-markers";
import { EDITOR_STORAGE_KEY } from "@/editor/lib/storage-key";
import { parseProject, type ParsedProject, ParseError } from "@/parser/parse";
import { SAMPLE_PROJECT } from "@/sample-project";
import { errorReason } from "@/utils/error-reason";

/** An error to show. Its line and column count from 0. */
export interface EditorError {
  message: string;
  line?: number;
  column?: number;
}

interface EditorState {
  yamlContent: string;
  parsedProject: ParsedProject | null;
  lastValidProject: ParsedProject | null;
  parseErrors: EditorError[];

  setYamlContent: (content: string) => void;
  parseCurrentContent: () => void;
}

export const useEditorStore = create<EditorState>()(
  persist(
    (set, get) => ({
      yamlContent: SAMPLE_PROJECT,
      parsedProject: null,
      lastValidProject: null,
      parseErrors: [],

      setYamlContent: (content: string) => {
        set({ yamlContent: content });
      },

      parseCurrentContent: () => {
        const { yamlContent } = get();

        try {
          const parsed = parseProject(yamlContent);
          set({
            parsedProject: parsed,
            lastValidProject: parsed,
            parseErrors: [],
          });
        } catch (err) {
          const parseErrors =
            err instanceof ParseError
              ? locateErrors(err, yamlContent)
              : [{ message: errorReason(err) }];

          // lastValidProject stays, so that the preview keeps showing it
          set({
            parsedProject: null,
            parseErrors,
          });
        }
      },
    }),
    {
      name: EDITOR_STORAGE_KEY,
      partialize: (state) => ({ yamlContent: state.yamlContent }),
    }
  )
);
