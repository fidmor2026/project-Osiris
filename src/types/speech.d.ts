interface OsirisSpeechRecognitionResult {
  readonly [index: number]: { readonly transcript: string };
  readonly length: number;
}

interface OsirisSpeechRecognitionEvent extends Event {
  readonly results: ArrayLike<OsirisSpeechRecognitionResult>;
}

interface OsirisSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface OsirisSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: OsirisSpeechRecognitionEvent) => void) | null;
  onerror:
    | ((event: OsirisSpeechRecognitionErrorEvent) => void)
    | null;
  start(): void;
}

interface Window {
  SpeechRecognition?: new () => OsirisSpeechRecognition;
  webkitSpeechRecognition?: new () => OsirisSpeechRecognition;
}
