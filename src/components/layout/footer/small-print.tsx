import { cn } from "@/lib/utils";

/**
 * The small print two forms of the footer end in, the signature and the
 * colophon (signature.tsx, colophon.tsx): the feed and sitemap links, and
 * the Footer Notes. Each form places the two itself and may add to their
 * classes; what they say and how they look is the same in both.
 *
 * 本站修改：RSS 与 Sitemap 链接已移除，FeedLinks 不再渲染任何内容，
 * 保留导出以兼容 signature.tsx / colophon.tsx 的现有引用。
 */

/** The feed and sitemap links on one line, each by name after its icon. */
export function FeedLinks({ className }: { className?: string }) {
  return <div className={cn("flex items-center gap-6 text-sm fuwari-text-75", className)} />;
}

/** The small type of the Footer Notes (footer-notes.tsx) in the small print. */
export const SMALL_NOTES = "text-xs leading-relaxed fuwari-text-50";
