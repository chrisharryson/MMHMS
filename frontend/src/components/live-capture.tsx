import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { streamAudio, streamVideo, type LiveSnapshot } from "@/lib/api";
import { Mic, Video, Square, Play } from "lucide-react";

type Props = {
  onTranscript?: (text: string) => void;
  onSnapshot?: (snapshot: LiveSnapshot) => void;
  showTranscript?: boolean;
};

type CaptureState = "idle" | "starting" | "live" | "stopping";

function supportsSpeechRecognition() {
  return typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window);
}

export function LiveCapture({ onTranscript, onSnapshot, showTranscript = true }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const finalTranscriptRef = useRef<string>("");

  const [state, setState] = useState<CaptureState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastUploadAt, setLastUploadAt] = useState<number | null>(null);
  const [sttEnabled, setSttEnabled] = useState(true);
  const [sttLive, setSttLive] = useState("");

  const canSTT = useMemo(() => supportsSpeechRecognition(), []);

  function pickMime(candidates: string[], fallback: string) {
    for (const c of candidates) {
      try {
        if ((window as any).MediaRecorder?.isTypeSupported?.(c)) return c;
      } catch {
        // ignore
      }
    }
    return fallback;
  }

  async function uploadChunk(kind: "audio" | "video", blob: Blob) {
    const next = kind === "audio" ? await streamAudio(blob) : await streamVideo(blob);
    setLastUploadAt(Date.now());
    onSnapshot?.(next);
  }

  async function start() {
    setError(null);
    setState("starting");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (e: any) {
      const name = (e?.name || "").toString();
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Camera/microphone permission blocked. Allow access in the browser site settings and retry.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("No camera/microphone found. Connect a device and retry.");
      } else {
        setError("Unable to start capture. Check browser permissions and devices.");
      }
      setState("idle");
      return;
    }

    streamRef.current = stream;
    if (videoRef.current) videoRef.current.srcObject = stream;

    const audioTracks = stream.getAudioTracks();
    if (!audioTracks.length) {
      setError("No microphone audio track detected. Check mic permissions and input device.");
    }
    const audioOnly = new MediaStream(audioTracks);
    const videoOnly = new MediaStream(stream.getVideoTracks());

    const audioMime = pickMime(["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg"], "audio/webm");
    const videoMime = pickMime(["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"], "video/webm");

    let audioRec: MediaRecorder;
    let videoRec: MediaRecorder;
    try {
      audioRec = new MediaRecorder(audioOnly, { mimeType: audioMime });
    } catch {
      audioRec = new MediaRecorder(audioOnly);
    }
    try {
      videoRec = new MediaRecorder(videoOnly, { mimeType: videoMime });
    } catch {
      videoRec = new MediaRecorder(videoOnly);
    }

    audioRec.ondataavailable = async (evt) => {
      if (evt.data.size === 0) return;
      try {
        await uploadChunk("audio", evt.data);
      } catch {
        setError("Audio streaming failed. Check backend / ffmpeg.");
      }
    };

    videoRec.ondataavailable = async (evt) => {
      if (evt.data.size === 0) return;
      try {
        await uploadChunk("video", evt.data);
      } catch {
        setError("Video streaming failed. Check backend / ffmpeg.");
      }
    };

    audioRecorderRef.current = audioRec;
    videoRecorderRef.current = videoRec;

    audioRec.start(2500);
    videoRec.start(4000);

    // Optional browser speech-to-text for real-time text modality
    let recognition: any = null;
    if (canSTT && sttEnabled) {
      finalTranscriptRef.current = "";
      setSttLive("");
      const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onresult = (event: any) => {
        let interim = "";
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += t;
          else interim += t;
        }

        const cleanedFinal = finalText.replace(/\s+/g, " ").trim();
        if (cleanedFinal.length > 0) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${cleanedFinal}`.trim();
          onTranscript?.(cleanedFinal);
        }

        const merged = `${finalTranscriptRef.current} ${interim}`.replace(/\s+/g, " ").trim();
        setSttLive(merged);
      };
      recognition.onerror = () => {
        setError("Live transcription not available in this browser/session.");
      };
      try {
        recognition.start();
      } catch {
        // ignore
      }
    }

    (streamRef.current as any).__recognition = recognition;

    setState("live");
  }

  async function stop() {
    setState("stopping");

    try {
      const r1 = audioRecorderRef.current;
      const r2 = videoRecorderRef.current;
      if (r1 && r1.state !== "inactive") r1.stop();
      if (r2 && r2.state !== "inactive") r2.stop();
    } catch {
      // ignore
    }

    try {
      const recognition: any = (streamRef.current as any)?.__recognition;
      if (recognition) recognition.stop();
    } catch {
      // ignore
    }

    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }

    if (videoRef.current) videoRef.current.srcObject = null;
    streamRef.current = null;
    audioRecorderRef.current = null;
    videoRecorderRef.current = null;

    setState("idle");
  }

  useEffect(() => {
    return () => {
      // cleanup on unmount
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
    };
  }, []);

  const isLive = state === "live";

  return (
    <Card className="bg-card/50">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Live Capture
          <div className="flex items-center gap-2">
            <Badge variant={isLive ? "success" : "outline"}>{isLive ? "Capturing" : "Ready"}</Badge>
          </div>
        </CardTitle>
        <CardDescription>Camera + mic streaming with rolling analysis updates.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <div className="overflow-hidden rounded-lg border border-border bg-secondary/20">
            <div className="aspect-video w-full">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <div className={cn("inline-flex items-center gap-1", isLive ? "text-emerald-200" : "")}
            >
              <Video className="h-4 w-4" />
              Video
            </div>
            <div className={cn("inline-flex items-center gap-1", isLive ? "text-emerald-200" : "")}
            >
              <Mic className="h-4 w-4" />
              Audio
            </div>
            <div>
              Last upload: {lastUploadAt ? new Date(lastUploadAt).toLocaleTimeString() : "—"}
            </div>
          </div>
        </div>

        {showTranscript ? (
          <div className="rounded-lg border border-border bg-secondary/20 p-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Live Transcript</div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSttEnabled((v) => !v)}
                disabled={!canSTT || isLive}
              >
                {canSTT ? (sttEnabled ? "STT: On" : "STT: Off") : "STT Unsupported"}
              </Button>
            </div>
            <div className="mt-2 min-h-[120px] whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {sttLive || "Start capture to see live speech-to-text (browser-based)."}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {!isLive ? (
            <Button type="button" onClick={start} disabled={state !== "idle"}>
              <Play className="h-4 w-4" />
              Start
            </Button>
          ) : (
            <Button type="button" variant="destructive" onClick={stop}>
              <Square className="h-4 w-4" />
              Stop
            </Button>
          )}

          {!showTranscript ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setSttEnabled((v) => !v)}
              disabled={!canSTT || isLive}
            >
              {canSTT ? (sttEnabled ? "STT: On" : "STT: Off") : "STT Unsupported"}
            </Button>
          ) : null}
        </div>

        <div className="text-xs text-muted-foreground">
          Note: audio/video are sent to backend for analysis; transcription uses browser STT for immediacy.
        </div>
      </CardContent>
    </Card>
  );
}
