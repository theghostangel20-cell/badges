import { useEffect, useState } from "react";
import grokMarkUrl from "../../assets/grok-mark.png";
import spacexsiUrl from "../../assets/spacexsi.jpg";
import { KratosMark } from "@/marks";
import { spacexsiMarkDataUrl } from "@/lib/spacexsi-image";

const sizes = {
  sm: { grok: 22, kratos: 20, cross: 20, text: "text-[19px]", gap: "gap-2" },
  md: { grok: 28, kratos: 24, cross: 24, text: "text-[22px]", gap: "gap-2.5" },
  lg: { grok: 34, kratos: 27, cross: 28, text: "text-[25px]", gap: "gap-3" },
} as const;

type BrandLockupProps = {
  size?: keyof typeof sizes;
  className?: string;
};

export function BrandLockup({ size = "lg", className = "" }: BrandLockupProps) {
  const spec = sizes[size];
  const [spacexsiSrc, setSpacexsiSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      setSpacexsiSrc(spacexsiMarkDataUrl(image, "dark-background"));
    };
    image.src = spacexsiUrl;
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <p
      className={`m-0 inline-flex flex-wrap items-center font-semibold text-foreground ${spec.gap} ${spec.text} ${className}`}
    >
      <img
        src={grokMarkUrl}
        alt=""
        width={spec.grok}
        height={spec.grok}
        className="block shrink-0"
      />
      <span>Grok Bot</span>
      {spacexsiSrc ? (
        <img
          src={spacexsiSrc}
          alt=""
          height={spec.cross}
          className="block shrink-0 w-auto"
          style={{ height: spec.cross }}
        />
      ) : (
        <span
          className="inline-block shrink-0"
          style={{ width: spec.cross, height: spec.cross }}
          aria-hidden
        />
      )}
      <KratosMark size={spec.kratos} />
      <span>Kratos Pay</span>
    </p>
  );
}