export {};

/**
 * Minimal browser Web API ambient declarations missing from standard DOM lib
 * in TypeScript 7 (`strict: true`, `checkJs: true`).
 */
declare global {
  interface DirectoryPickerOptions {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: FileSystemHandle | 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
  }

  interface SpeechRecognitionConstructor {
    new (): SpeechRecognitionInstance;
  }

  interface SpeechRecognitionAlternativeLike {
    readonly transcript: string;
    readonly confidence: number;
  }

  interface SpeechRecognitionResultLike {
    readonly isFinal: boolean;
    readonly length: number;
    [index: number]: SpeechRecognitionAlternativeLike;
  }

  interface SpeechRecognitionResultListLike {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  }

  interface SpeechRecognitionEventLike extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultListLike;
  }

  interface SpeechRecognitionErrorEventLike extends Event {
    readonly error: string;
    readonly message: string;
  }

  interface SpeechRecognitionInstance extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    maxAlternatives: number;
    onstart: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
    onend: ((this: SpeechRecognitionInstance, ev: Event) => unknown) | null;
    onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEventLike) => unknown) | null;
    onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEventLike) => unknown) | null;
    start(): void;
    stop(): void;
    abort(): void;
  }

  interface Navigator {
    standalone?: boolean;
  }

  interface Window {
    webkitAudioContext?: typeof AudioContext;
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
    showDirectoryPicker?: (options?: DirectoryPickerOptions) => Promise<FileSystemDirectoryHandle>;
    _ekotoneLastExpPetTime?: number;
  }
}
