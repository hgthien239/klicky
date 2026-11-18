"use client";
import { useState } from "react";
import { Columns2 } from "lucide-react";
export default function BeforeAfterSlider({ before, after }: { before: string; after: string }) {
  const [position, setPosition] = useState(52);
  return <div className="before-after" style={{ "--split": `${position}%` } as React.CSSProperties}>
    <img className="ba-image" src={before} alt="Ảnh trước chỉnh sửa"/>
    <div className="ba-after"><img className="ba-image" src={after} alt="Ảnh sau chỉnh sửa"/></div>
    <span className="ba-label ba-before-label">BEFORE</span><span className="ba-label ba-after-label">AFTER</span>
    <div className="ba-line"><span><Columns2 size={16}/></span></div>
    <input aria-label="So sánh trước và sau" type="range" min="0" max="100" value={position} onChange={(e) => setPosition(Number(e.target.value))}/>
  </div>;
}
