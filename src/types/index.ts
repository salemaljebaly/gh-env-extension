// A single parsed secret from a .env file
export interface EnvSecret {
  key: string;
  value: string;
}

// Result of parsing a .env file
export interface ParseResult {
  secrets: EnvSecret[];
  skipped: SkippedEntry[];
}

export interface SkippedEntry {
  line: string;
  reason: string;
}

// Validation result for a secret name
export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

// The upload queue stored in chrome.storage.session
export interface UploadQueue {
  secrets: EnvSecret[];
  currentIndex: number;
  repo: string;
  environment?: string;
  startedAt: number;
  overwrite?: boolean;      // true = route existing secrets to /edit instead of skipping
  existingKeys?: string[];  // secret names already on GitHub at upload start
}

// Queue for deleting existing secrets one by one
export interface DeleteQueue {
  names: string[];      // remaining secret names to delete
  repo: string;
  deletedCount: number; // successfully deleted so far
}

// Upload progress, kept in chrome.storage.session alongside the queue
export interface UploadProgress {
  total: number;
  succeeded: number;
  skipped: number;  // already existed on GitHub
  failed: number;
  status: 'idle' | 'running' | 'done' | 'error';
  failedKeys: string[];
  skippedKeys: string[];
}

// Messages passed between content script <-> service worker <-> popup
export type MessageType =
  | 'SET_QUEUE'
  | 'GET_QUEUE'
  | 'ADVANCE_QUEUE'
  | 'CLEAR_QUEUE'
  | 'GET_PROGRESS'
  | 'UPDATE_PROGRESS'
  | 'GET_TAB_INFO'
  | 'SESSION_GET'
  | 'SESSION_SET'
  | 'SESSION_REMOVE';

export interface Message {
  type: MessageType;
  payload?: unknown;
}

// Info the popup requests about the current tab
export interface TabInfo {
  isSecretPage: boolean;
  repo: string;
}
