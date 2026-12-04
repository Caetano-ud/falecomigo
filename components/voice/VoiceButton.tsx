import { Ionicons } from "@expo/vector-icons";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";

import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";

type Phase = "idle" | "starting" | "recording" | "uploading";

interface VoiceButtonProps {
  /** Recebe o texto transcrito, já limpo. */
  onText: (text: string) => void;
  onError: (message: string) => void;
  maxSeconds?: number;
  /** Desativa o botão (ex.: quando o campo está bloqueado). */
  disabled?: boolean;
}

function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function mimeForUri(uri: string): string {
  if (uri.endsWith(".wav")) return "audio/wav";
  if (uri.endsWith(".webm")) return "audio/webm";
  if (uri.endsWith(".mp3")) return "audio/mpeg";
  return Platform.OS === "web" ? "audio/webm" : "audio/m4a";
}

/** Na web o URI é um blob: lê-se por fetch; no nativo, pelo file system. */
async function readBase64(uri: string): Promise<string> {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    const chunk = 0x8000;
    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
    }
    return btoa(binary);
  }
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}

/**
 * Botão de ditado: grava no dispositivo com `expo-audio` (incluído no Expo Go) e
 * envia o áudio ao servidor, que transcreve. Nenhum modelo de fala corre no telemóvel.
 */
export function VoiceButton({ onText, onError, maxSeconds = 120, disabled }: VoiceButtonProps) {
  const colors = useColors();
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<Phase>("idle");
  const busyRef = useRef(false);
  const autoStopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finishRef = useRef<(mode: "send" | "discard") => void>(() => undefined);

  const status = trpc.voice.status.useQuery(undefined, { staleTime: 5 * 60_000, retry: false });
  const transcribe = trpc.voice.transcribe.useMutation();

  const available = status.data?.available ?? true;
  const reason = status.data?.detail ?? "A verificar transcrição…";

  const stopWatch = useCallback(() => {
    if (autoStopRef.current) clearInterval(autoStopRef.current);
    autoStopRef.current = null;
  }, []);

  const finish = useCallback(
    async (mode: "send" | "discard") => {
      if (busyRef.current) return;
      busyRef.current = true;
      stopWatch();
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(
          () => undefined,
        );
        const uri = recorder.uri;
        if (mode === "discard" || !uri) {
          setPhase("idle");
          return;
        }
        if (recorderState.durationMillis < 800) {
          setPhase("idle");
          onError("Gravação demasiado curta. Fale durante alguns segundos.");
          return;
        }
        setPhase("uploading");
        const audio = await readBase64(uri);
        const result = await transcribe.mutateAsync({ audio, mime: mimeForUri(uri) });
        onText(result.text);
        setPhase("idle");
      } catch (error) {
        setPhase("idle");
        onError(error instanceof Error ? error.message : "Não foi possível transcrever a gravação.");
      } finally {
        busyRef.current = false;
      }
    },
    [onError, onText, recorder, recorderState.durationMillis, stopWatch, transcribe],
  );

  const start = useCallback(async () => {
    setPhase("starting");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setPhase("idle");
        onError("Permissão de microfone recusada. Autorize nas definições do telemóvel.");
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase("recording");
      // Para automaticamente no limite, para não enviar áudio que o servidor vai recusar.
      stopWatch();
      autoStopRef.current = setInterval(() => {
        if (recorder.getStatus().durationMillis >= maxSeconds * 1000) {
          void finishRef.current("send");
        }
      }, 500);
    } catch (error) {
      setPhase("idle");
      onError(error instanceof Error ? error.message : "Não foi possível iniciar a gravação.");
    }
  }, [maxSeconds, onError, recorder, stopWatch]);

  // Mantém a paragem automática a apontar para a versão atual de `finish`.
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // Limpa o temporizador se o ecrã sair enquanto se grava.
  useEffect(() => {
    return () => {
      if (autoStopRef.current) clearInterval(autoStopRef.current);
    };
  }, []);

  if (phase === "recording" || phase === "uploading") {
    return (
      <View className="flex-row items-center gap-2 rounded-full border border-error/50 bg-surface px-2 py-1">
        {phase === "uploading" ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <View className="h-2 w-2 rounded-full bg-error" />
        )}
        <Text className="text-[12px] font-medium text-foreground">
          {phase === "uploading" ? "A transcrever…" : formatClock(recorderState.durationMillis)}
        </Text>
        {phase === "recording" ? (
          <>
            <Pressable
              accessibilityLabel="Parar gravação e transcrever"
              hitSlop={8}
              onPress={() => void finish("send")}
              className="h-7 w-7 items-center justify-center rounded-full bg-primary"
            >
              <Ionicons name="stop" size={14} color={colors.background} />
            </Pressable>
            <Pressable
              accessibilityLabel="Cancelar gravação"
              hitSlop={8}
              onPress={() => void finish("discard")}
              className="h-7 w-7 items-center justify-center rounded-full border border-border"
            >
              <Ionicons name="close" size={14} color={colors.muted} />
            </Pressable>
          </>
        ) : null}
      </View>
    );
  }

  const blocked = disabled || !available || phase === "starting";

  return (
    <Pressable
      accessibilityLabel={available ? "Ditar com o microfone" : reason}
      accessibilityHint="Grava a sua fala e insere o texto no campo"
      hitSlop={6}
      disabled={blocked}
      onPress={() => void start()}
      className={
        blocked
          ? "h-8 w-8 items-center justify-center rounded-full border border-border opacity-40"
          : "h-8 w-8 items-center justify-center rounded-full border border-primary/40 bg-surface"
      }
    >
      {phase === "starting" ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Ionicons name="mic-outline" size={16} color={colors.primary} />
      )}
    </Pressable>
  );
}
