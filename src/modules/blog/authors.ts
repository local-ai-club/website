import { z } from "zod";

import rawAuthorsData from "../../../content/blog/authors.json";

const httpUrlSchema = z
  .string()
  .trim()
  .url("链接格式不合法")
  .refine((value) => /^https?:\/\//i.test(value), "链接必须使用 http 或 https 协议");

const authorSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().min(1).max(320),
  github: httpUrlSchema.optional(),
  x: httpUrlSchema.optional(),
  website: httpUrlSchema.optional(),
});

const authorsFileSchema = z.object({
  authors: z.array(authorSchema),
});

export type BlogAuthor = z.infer<typeof authorSchema>;

const parsedAuthors = authorsFileSchema.parse(rawAuthorsData).authors;

const AUTHOR_INDEX = new Map<string, BlogAuthor>();
for (const author of parsedAuthors) {
  AUTHOR_INDEX.set(author.id.toLowerCase(), author);
  AUTHOR_INDEX.set(author.name.toLowerCase(), author);
}

export function listBlogAuthors(): readonly BlogAuthor[] {
  return parsedAuthors;
}

export function getBlogAuthor(idOrName: string): BlogAuthor | null {
  const key = idOrName.trim().toLowerCase();
  if (!key) return null;
  return AUTHOR_INDEX.get(key) ?? null;
}

export function formatSocialHandle(url: string): string {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split("/").filter(Boolean)[0];
    if (segment) {
      return `@${segment.replace(/^@/, "")}`;
    }
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
