"use client";

import { useState } from "react";
import { ChevronDown, List } from "lucide-react";

export type NewsHeading = {
  id: string;
  title: string;
  level: number;
};

type NewsArticleTocProps = {
  headings: NewsHeading[];
};

export default function NewsArticleToc({ headings }: NewsArticleTocProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!headings.length) return null;

  return (
    <aside className={`news-article-toc${isOpen ? " is-open" : ""}`}>
      <button
        type="button"
        className="news-article-toc-toggle"
        aria-controls="news-article-toc-panel"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <List size={17} />
        <span>Mục lục</span>
        <ChevronDown size={16} className="news-article-toc-chevron" />
      </button>
      <nav
        id="news-article-toc-panel"
        className="news-article-toc-panel"
        aria-label="Mục lục"
      >
        <h2>Nội dung bài viết</h2>
        <ol>
          {headings.map((heading) => (
            <li
              key={heading.id}
              className={`news-article-toc-level-${heading.level}`}
            >
              <a href={`#${heading.id}`} onClick={() => setIsOpen(false)}>
                {heading.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </aside>
  );
}
