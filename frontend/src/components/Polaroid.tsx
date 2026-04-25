import { motion } from "framer-motion";
import type { CardImage } from "../lib/types";

interface PolaroidProps {
  image?: CardImage;
  caption?: string;
  placeholder?: string;
  rotate?: number;
  tape?: "top" | "corners" | "none";
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
  className?: string;
}

const sizeMap = {
  sm: "w-40",
  md: "w-56",
  lg: "w-72",
};

export function Polaroid({
  image,
  caption,
  placeholder,
  rotate = 0,
  tape = "top",
  size = "md",
  onClick,
  className = "",
}: PolaroidProps) {
  const label = image?.caption || caption || placeholder || "";

  return (
    <motion.div
      style={{ transform: `rotate(${rotate}deg)` }}
      whileHover={{ rotate: rotate * 0.5, scale: 1.03 }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
      onClick={onClick}
      className={`relative ${sizeMap[size]} select-none bg-polaroid p-3 pb-10 shadow-polaroid ring-1 ring-black/5 ${
        onClick ? "cursor-pointer" : ""
      } ${className}`}
    >
      {tape === "top" && (
        <span
          className="tape-strip"
          style={{
            top: "-10px",
            left: "28%",
            width: "44%",
            height: "16px",
            transform: "rotate(-3deg)",
          }}
        />
      )}
      {tape === "corners" && (
        <>
          <span
            className="tape-strip"
            style={{
              top: "-8px",
              left: "-10px",
              width: "44px",
              height: "14px",
              transform: "rotate(-35deg)",
            }}
          />
          <span
            className="tape-strip"
            style={{
              top: "-8px",
              right: "-10px",
              width: "44px",
              height: "14px",
              transform: "rotate(35deg)",
            }}
          />
        </>
      )}

      <div className="relative aspect-[4/5] w-full overflow-hidden bg-paperDark ring-1 ring-black/10">
        {image?.url ? (
          <img
            src={image.url}
            alt={label || "card"}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-paperDark to-paper text-center font-hand text-sepia/60">
            <span className="text-3xl">·</span>
            <span className="px-4 text-sm">{placeholder || "photo goes here"}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(transparent_60%,rgba(0,0,0,0.28))] mix-blend-multiply" />
      </div>
      <div className="mt-3 line-clamp-2 text-center font-hand text-lg leading-tight text-ink/80">
        {label}
      </div>
    </motion.div>
  );
}
