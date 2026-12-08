import { dispatch } from "../lib/dispatch";
import type { WorkerRequest, WorkerResponse } from "../lib/types";

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void;
};

scope.onmessage = async (event) => {
  const { id, op, files, names, options } = event.data;
  try {
    const result = await dispatch({
      op,
      files: files.map((file) => new Uint8Array(file)),
      names,
      options,
      onProgress: (value, label) => {
        scope.postMessage({ id, type: "progress", value, label });
      },
    });
    const outgoing = result.files.map((file) => {
      const copy = new Uint8Array(file.bytes);
      return { name: file.name, mime: file.mime, bytes: copy.buffer };
    });
    scope.postMessage(
      { id, type: "done", files: outgoing, note: result.note, entries: result.entries },
      outgoing.map((file) => file.bytes),
    );
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "Terjadi kesalahan saat memproses file.";
    scope.postMessage({ id, type: "error", message });
  }
};
