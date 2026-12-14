import { useLayoutEffect, useRef, useState } from "react";
import { appendSegment, createVoiceInput, suggestLanguage, type Locale, type VoiceStatus } from "@/lib/voiceInput";

export function useVoiceInput(value: string, onChange: (value: string) => void) {
  const latest = useRef({ value, onChange });
  const [status, setStatus] = useState<VoiceStatus>({ phase: "idle", message: "" });
  const [suggestion, setSuggestion] = useState("");
  const [locale, setLocale] = useState<Locale>("en-IN");
  const sample = useRef("");
  const controller = useRef<ReturnType<typeof createVoiceInput> | null>(null);

  useLayoutEffect(() => { latest.current = { value, onChange }; }, [value, onChange]);
  useLayoutEffect(() => {
    const voice = createVoiceInput(setStatus, segment => {
      const next = appendSegment(latest.current.value, segment);
      if (next === null) return false;
      latest.current.value = next;
      latest.current.onChange(next);
      sample.current = (sample.current + " " + segment).slice(-1500);
      setSuggestion(suggestLanguage(sample.current));
      return true;
    });
    controller.current = voice;
    return () => {
      controller.current = null;
      voice.dispose();
    };
  }, []);

  function edit(text: string) {
    latest.current.value = text;
    if (!text) {
      setSuggestion("");
      sample.current = "";
    }
    onChange(text);
  }

  function toggle() {
    const voice = controller.current;
    if (!voice) return;
    if (voice.busy()) return voice.stop();
    sample.current = "";
    setSuggestion("");
    voice.start(locale, latest.current.value.length);
  }

  return { status, suggestion, locale, setLocale, edit, toggle, busy: () => Boolean(controller.current?.busy()),
    active: status.phase !== "idle" && status.phase !== "error" };
}
