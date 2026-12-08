export type OutputFile = {
  name: string;
  mime: string;
  bytes: Uint8Array;
};

export type ZipEntryInfo = {
  name: string;
  size: number;
  image: boolean;
  width?: number;
  height?: number;
};

export type JobResult = {
  files: OutputFile[];
  note?: string;
  entries?: ZipEntryInfo[];
  before?: number;
  after?: number;
};

export type ProgressFn = (value: number, label: string) => void;

export type LocalFile = {
  id: string;
  name: string;
  size: number;
  type: string;
  buffer: ArrayBuffer;
  width?: number;
  height?: number;
  targetWidth?: number;
  targetHeight?: number;
  lockAspect?: boolean;
};

export type PageSlot = {
  id: string;
  index: number;
  rotation: number;
};

export type WorkerRequest = {
  id: string;
  op: string;
  files: ArrayBuffer[];
  names: string[];
  options: Record<string, unknown>;
};

export type WorkerResponse =
  | { id: string; type: "progress"; value: number; label: string }
  | {
      id: string;
      type: "done";
      files: { name: string; mime: string; bytes: ArrayBuffer }[];
      note?: string;
      entries?: ZipEntryInfo[];
    }
  | { id: string; type: "error"; message: string };
