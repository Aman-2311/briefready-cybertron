import { useEffect, useRef, useState } from "react";
import { importDocuments } from "@/lib/fileImport";

export type DocumentReceiver = (text: string, notice?: string) => void;

export function useDocumentImport(receive: DocumentReceiver, status: (text: string) => void) {
  const current = useRef<AbortController | null>(null);
  const [reading, setReading] = useState(false);
  useEffect(() => () => { current.current?.abort(); }, []);

  async function read(files: File[]) {
    if (!files.length || current.current) return;
    const controller = new AbortController();
    current.current = controller;
    setReading(true);
    status("Reading documents locally…");
    try {
      const result = await importDocuments(files, controller.signal);
      if (!controller.signal.aborted) {
        status("");
        receive(result.text, result.notice);
      }
    } catch (error) {
      if (!controller.signal.aborted) status(error instanceof Error ? error.message : "Import failed. Try another file.");
    } finally {
      current.current = null;
      if (!controller.signal.aborted) setReading(false);
    }
  }

  return { reading, read, busy: () => current.current !== null };
}
