import {
  extractEmbeddedCover,
  type EmbeddedCoverWorkerResponse,
} from "../lib/extractEmbeddedCover";

self.onmessage = (event: MessageEvent<Blob>) => {
  void extractEmbeddedCover(event.data)
    .then((cover) => {
      const response: EmbeddedCoverWorkerResponse = cover
        ? { type: "cover", ...cover }
        : { type: "none" };
      self.postMessage(response);
    })
    .catch(() => {
      self.postMessage({
        type: "none",
      } satisfies EmbeddedCoverWorkerResponse);
    });
};
