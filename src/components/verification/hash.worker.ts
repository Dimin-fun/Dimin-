import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

const chunkSize = 1024 * 1024;
self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  const hash = sha256.create();
  try {
    let last = 0;
    for (let position = 0; position < file.size; position += chunkSize) {
      const end = Math.min(position + chunkSize, file.size);
      const chunk = await file.slice(position, end).arrayBuffer();
      if (chunk.byteLength !== end - position) throw new Error("Incomplete read");
      hash.update(new Uint8Array(chunk));
      if (performance.now() - last >= 80 || end === file.size) {
        last = performance.now();
        self.postMessage({ processed: end });
      }
    }
    self.postMessage({ processed: file.size, digest: bytesToHex(hash.digest()) });
  } catch {
    self.postMessage({ failed: true });
  } finally {
    hash.destroy();
  }
};
