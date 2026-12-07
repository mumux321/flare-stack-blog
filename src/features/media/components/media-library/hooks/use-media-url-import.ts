import { useState } from "react";
import { toast } from "@/lib/toast";
import { extractImageKey } from "@/features/media/utils/media.utils";
import { m } from "@/paraglide/messages";
import type { MediaAsset } from "../types";

/**
 * Imports an image URL into the media library. A URL of a library image
 * already in `known` resolves to it without importing again. Resolves with
 * `null` (after a toast) when the import fails. Every list of the library
 * reads again after an import, so the new image is in it.
 *
 * 本站修改：直接使用原链接，不再下载并上传到 R2 存储库。
 * 发布的文章中图片保留外部原链接，不采集到储存库。
 */
export function useMediaUrlImport(known: ReadonlyArray<MediaAsset>) {
  const [importing, setImporting] = useState(false);

  const importUrl = async (url: string): Promise<MediaAsset | null> => {
    const trimmed = url.trim();
    if (!trimmed) return null;

    const existingKey = extractImageKey(trimmed);
    const existing = existingKey
      ? known.find((item) => item.key === existingKey)
      : undefined;
    if (existing) return existing;

    setImporting(true);
    try {
      // 直接使用原链接，不调用 orpcClient.media.importFromUrl 下载重传。
      // 构造一个仅含 url 的 MediaAsset，下游（fillImagePlaceholder）只读取 url / width / height。
      return {
        url: trimmed,
        key: "",
        postCount: 0,
        revisionOnlyPostCount: 0,
        revisionCount: 0,
        momentCount: 0,
        isCover: false,
      } as MediaAsset;
    } catch {
      toast.error(m.media_import_fail());
      return null;
    } finally {
      setImporting(false);
    }
  };

  return { importUrl, importing };
}
