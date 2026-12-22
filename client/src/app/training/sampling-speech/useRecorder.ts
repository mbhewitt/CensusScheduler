import { useCallback, useEffect, useRef, useState } from "react";

// Record in the browser, play it back, record again (#969). The take lives in
// memory only, as a blob: URL; nothing here sends or stores it.

export const MAX_SECONDS = 120;

export interface Take {
  blob: Blob;
  url: string;
  video: boolean;
}

export const useRecorder = () => {
  const [state, setState] = useState<
    "blocked" | "idle" | "recording" | "starting"
  >("idle");
  const [seconds, setSeconds] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [take, setTake] = useState<Take | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);

  // leaving the page turns the camera off
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(
    () => () => {
      if (take) URL.revokeObjectURL(take.url);
    },
    [take]
  );
  useEffect(() => {
    if (state !== "recording") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [state]);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);
  useEffect(() => {
    if (seconds >= MAX_SECONDS) stop();
  }, [seconds, stop]);

  const start = async (video: boolean) => {
    if (state === "starting") return;
    setState("starting");
    let media: MediaStream | null = null;
    try {
      // throws on an old browser, an http:// page or a refused permission
      media = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: video && { facingMode: "user", width: { ideal: 480 } },
      });
      if (!alive.current) throw new Error("left the page");
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(media, {
        audioBitsPerSecond: 48_000,
        videoBitsPerSecond: 400_000,
      });
      const live = media;
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        live.getTracks().forEach((t) => t.stop());
        if (!alive.current) return;
        const blob = new Blob(chunks, {
          type: rec.mimeType || (video ? "video/webm" : "audio/webm"),
        });
        setTake({ blob, url: URL.createObjectURL(blob), video });
        setStream(null);
        setState("idle");
      };
      rec.start();
      recorder.current = rec;
      setTake(null);
      setSeconds(0);
      setStream(media);
      setState("recording");
    } catch {
      media?.getTracks().forEach((t) => t.stop());
      setState("blocked");
    }
  };

  return { seconds, start, state, stop, stream, take };
};
