import { useEffect, useState } from "react";
import {
  CrossBeamNative,
  CrossBeamNativeEvents,
} from "@/native/crossbeamNative";
import { platformFeatureService } from "@/services/platformFeatureService";
import { friendlyErrorMessage } from "@/utils/userMessage";
import type { SelectedFile } from "@/types/domain";

export function useShareIntent() {
  const [sharedFiles, setSharedFiles] = useState<SelectedFile[]>([]);
  const [shareError, setShareError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let requested = false;
    let reading = false;
    const importShares = async () => {
      requested = true;
      if (reading) return;
      reading = true;
      try {
        while (mounted && requested) {
          requested = false;
          const shares =
            (await CrossBeamNative?.consumeAndroidShares?.()) ?? [];
          for (const share of shares) {
            const files = share.files.map((file) => ({
              ...file,
              id: file.uri,
            }));
            if (share.text && files.length < 100) {
              const text = await platformFeatureService.createClipboardBeamFile(
                share.text,
              );
              if (text) files.push(text);
            }
            if (!mounted) return;
            if (files.length)
              setSharedFiles((current) => [...current, ...files]);
            setShareError(
              share.error ? friendlyErrorMessage(share.error, "share") : null,
            );
          }
        }
      } catch {
        if (mounted) setShareError(friendlyErrorMessage(null, "share"));
      } finally {
        reading = false;
      }
    };

    const subscription = CrossBeamNativeEvents?.addListener(
      "onAndroidShareReceived",
      () => void importShares(),
    );
    void importShares();
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  return { sharedFiles, setSharedFiles, shareError };
}
