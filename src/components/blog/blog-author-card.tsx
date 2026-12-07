import { ArrowUpRight } from "lucide-react";

import { CropMarks } from "@/components/ui/crop-marks";
import { formatSocialHandle, type BlogAuthor } from "@/modules/blog/authors";

interface SocialItem {
  label: string;
  handle: string;
  href: string;
}

function collectSocialLinks(author: BlogAuthor): SocialItem[] {
  const links: SocialItem[] = [];
  if (author.github) {
    links.push({
      label: "GitHub",
      handle: formatSocialHandle(author.github),
      href: author.github,
    });
  }
  if (author.x) {
    links.push({
      label: "X",
      handle: formatSocialHandle(author.x),
      href: author.x,
    });
  }
  if (author.website) {
    links.push({
      label: "主页",
      handle: formatSocialHandle(author.website),
      href: author.website,
    });
  }
  return links;
}

export function BlogAuthorCard({ author }: { author: BlogAuthor }) {
  const socials = collectSocialLinks(author);

  return (
    <section id="article-author" aria-label="作者介绍" className="blog-author">
      <CropMarks />

      <div className="blog-author__head">
        <div className="blog-author__identity">
          <h2 className="blog-author__name">{author.name}</h2>
          {author.role && <span className="blog-author__role">{author.role}</span>}
        </div>

        {socials.length > 0 && (
          <ul className="blog-author__links" aria-label="作者社交账号">
            {socials.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="blog-author__link"
                >
                  <span className="blog-author__link-platform">{item.label}</span>
                  <span className="blog-author__link-handle">{item.handle}</span>
                  <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span className="sr-only">（在新标签页打开）</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="blog-author__bio">{author.bio}</p>
    </section>
  );
}
