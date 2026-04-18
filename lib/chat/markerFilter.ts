// lib/chat/markerFilter.ts

/**
 * Extract text from a LangChain chunk. Handles content as string or as array
 * of content blocks (e.g. [{ type: "text", text: "..." }]).
 */
function extractTextFromChunk(chunk: unknown): string | null {
  if (!chunk || typeof chunk !== "object" || !("content" in chunk)) {
    return null;
  }
  const content = (chunk as { content: unknown }).content;
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((block) => {
        if (block && typeof block === "object" && "text" in block) {
          const t = (block as { text?: unknown }).text;
          return typeof t === "string" ? t : "";
        }
        return "";
      })
      .join("");
  }
  return null;
}

/**
 * Creates a filtered stream that removes phase completion markers on the fly,
 * even if the marker spans multiple chunks. Maintains streaming behavior.
 * Returns both the stream and a promise that resolves when processing is complete.
 */
export async function createFilteredChunkStream<T = unknown>(
  langchainStream: AsyncIterable<T>,
  marker: string,
  onRawTextAccumulated: (raw: string) => void,
): Promise<{
  stream: ReadableStream<T>;
  processingComplete: Promise<string>;
}> {
  let rawFullResponseText = "";
  let rollingBuffer = ""; // carry across chunks
  const markerLen = marker.length;
  const markerRegex = new RegExp(
    marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "g",
  );

  let resolveProcessing: (value: string) => void;
  const processingComplete = new Promise<string>((resolve) => {
    resolveProcessing = resolve;
  });

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of langchainStream) {
          const segment = extractTextFromChunk(chunk);
          if (segment !== null) {

            // Accumulate raw text for phase detection later
            rawFullResponseText += segment;
            onRawTextAccumulated(rawFullResponseText);

            // Rolling filter logic: combine buffer + new segment
            let combined = rollingBuffer + segment;
            // Remove all markers from the combined string
            combined = combined.replace(markerRegex, "");

            // Decide what to emit now vs what to keep in buffer
            const safeLen = Math.max(0, combined.length - (markerLen - 1));
            const toEmit = combined.slice(0, safeLen);
            rollingBuffer = combined.slice(safeLen); // last markerLen-1 chars

            if (toEmit.length > 0) {
              controller.enqueue({
                ...(chunk as Record<string, unknown>),
                content: toEmit,
              } as T);
            }
          }
          if (segment === null) {
            // Non-text chunks go straight through
            controller.enqueue(chunk);
          }
        }

        // Flush tail buffer when stream ends
        if (rollingBuffer.length > 0) {
          const finalText = rollingBuffer.replace(markerRegex, "");
          if (finalText.length > 0) {
            controller.enqueue({
              content: finalText,
            } as T);
          }
        }

        controller.close();
        resolveProcessing(rawFullResponseText);
      } catch (error) {
        controller.error(error);
        resolveProcessing(rawFullResponseText);
      }
    },
  });

  return { stream, processingComplete };
}

