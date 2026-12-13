import DOMPurify from "dompurify";
import { Utensils } from "lucide-react";

export function SlotMenu({ menu }) {
  if (!menu?.trim()) return null;

  const html = DOMPurify.sanitize(menu, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "b", "em", "i", "ul", "ol", "li",
      "h1", "h2", "h3", "h4", "h5", "h6",
    ],
    ALLOWED_ATTR: ["start"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  if (!html.trim()) return null;

  return (
    <details open className="min-w-0 rounded-xl border bg-muted/30 px-4">
      <summary className="cursor-pointer py-3 text-sm font-medium">
        <Utensils aria-hidden="true" className="mx-2 inline size-4" />
        Menu
      </summary>
      <div
        className="prose prose-sm max-w-none border-t py-3 wrap-anywhere whitespace-pre-line dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </details>
  );
}
