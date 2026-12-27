import { loader } from "@monaco-editor/react";
// The full editor without the languages that monaco-editor's main entry adds
import "monaco-editor/esm/vs/editor/edcore.main";
import "monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";

// YAML has no language worker of its own, so this one serves everything
window.MonacoEnvironment = { getWorker: () => new EditorWorker() };

// Without this, the React wrapper downloads Monaco from a CDN
loader.config({ monaco });
