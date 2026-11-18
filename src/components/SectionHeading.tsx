import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export default function SectionHeading({ eyebrow, title, description, link, linkLabel = "Xem tất cả" }: { eyebrow?: string; title: string; description?: string; link?: string; linkLabel?: string }) {
  return <div className="section-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2>{description && <p>{description}</p>}</div>{link && <Link className="text-link" href={link}>{linkLabel}<ArrowUpRight size={16}/></Link>}</div>;
}
