import { useEffect, useState } from "react";
import { analyzePalm, type AnalyzeResponse } from "../lib/api";
import { track } from "../lib/analytics";

interface State {
  loading: boolean;
  data: AnalyzeResponse | null;
  error: string | null;
}

export function useReading(readingId: string | undefined) {
  const [state, setState] = useState<State>({
    loading: true,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!readingId) return;
    let cancelled = false;
    setState({ loading: true, data: null, error: null });
    track("reading_analyze_started", { reading_id: readingId });
    analyzePalm(readingId)
      .then((data) => {
        if (cancelled) return;
        setState({ loading: false, data, error: null });
        track("reading_analyze_completed", {
          reading_id: readingId,
          premium: data.premium,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Unknown error";
        setState({ loading: false, data: null, error: message });
        track("reading_analyze_failed", { reading_id: readingId, message });
      });
    return () => {
      cancelled = true;
    };
  }, [readingId]);

  return state;
}
