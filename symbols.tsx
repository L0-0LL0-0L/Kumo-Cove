// The same inline faces identify the brothers in the controls and the notebook.
/** Small hand-drawn line icons and the brothers' faces. All original, all inline SVG. */
import type { ReactNode, SVGProps } from "react";

import type { TwinId } from "./types";
import type { Chapter } from "./story";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 18, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const SunIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 7.6c2.5-.1 4.5 1.9 4.4 4.4-.1 2.4-2 4.3-4.4 4.4-2.5.1-4.5-1.9-4.4-4.4.1-2.4 2-4.3 4.4-4.4Z" />
    <path d="M12 2.8v1.9M12 19.3v1.9M3 12.1h1.9M19.1 11.9H21M5.6 5.7l1.3 1.4M17.1 17l1.3 1.4M5.5 18.4l1.4-1.3M17 7l1.4-1.4" />
  </Svg>
);
export const MoonIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M19.6 14.4A8 8 0 0 1 9.5 4.3c-.2 0-.5.1-.7.2a8.1 8.1 0 1 0 10.9 10.6c0-.2 0-.5-.1-.7Z" />
    <path d="M16.2 5.2l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5.5-1.2Z" />
  </Svg>
);
export const CloudIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 18.2c-2.3 0-4-1.6-4-3.7 0-1.9 1.4-3.4 3.3-3.6.5-2.7 2.7-4.6 5.5-4.6 2.6 0 4.7 1.7 5.4 4 2.2.2 3.8 1.8 3.8 3.9 0 2.2-1.8 4-4.2 4H7Z" />
  </Svg>
);
export const BreezeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 9.4h10.2c1.7 0 3-1.2 3-2.7S15 4 13.5 4c-1.2 0-2.2.7-2.5 1.8" />
    <path d="M3 13.6h14.6c1.6 0 2.9 1.2 2.9 2.7s-1.3 2.7-2.9 2.7c-1.2 0-2.2-.7-2.6-1.7" />
    <path d="M3 17.6h7.2" />
  </Svg>
);
export const RainIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7.2 14.6c-2.3 0-4.2-1.5-4.2-3.6 0-1.8 1.4-3.3 3.3-3.5.5-2.6 2.7-4.3 5.5-4.3 2.6 0 4.7 1.6 5.4 3.8 2.2.2 3.8 1.7 3.8 3.7 0 2.2-1.8 3.9-4.2 3.9" />
    <path d="M8.6 17.2l-1 3M12.6 16.4l-1 3M16.6 17.2l-1 3" />
  </Svg>
);
export const AutoIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.2 12.4a7.9 7.9 0 0 1 13.6-5.3" />
    <path d="M18.3 3.6l-.3 3.7-3.7-.4" />
    <path d="M19.8 11.6a7.9 7.9 0 0 1-13.6 5.3" />
    <path d="M5.7 20.4l.3-3.7 3.7.4" />
  </Svg>
);
export const SunriseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0" />
    <path d="M12 4.2v4.3M9.6 6.4L12 4l2.4 2.4M4.2 13.5l1.5.9M19.8 13.5l-1.5.9" />
  </Svg>
);
export const SunsetIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0" />
    <path d="M12 3.8v4.5M9.6 6L12 8.4 14.4 6M4.2 13.5l1.5.9M19.8 13.5l-1.5.9" />
  </Svg>
);
export const SoundOnIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9.6v4.8h3.2L12 18.6V5.4L7.2 9.6H4Z" />
    <path d="M15.4 9.2c.8.7 1.3 1.7 1.3 2.8s-.5 2.1-1.3 2.8M18 6.6c1.5 1.4 2.4 3.3 2.4 5.4s-.9 4-2.4 5.4" />
  </Svg>
);
export const SoundOffIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9.6v4.8h3.2L12 18.6V5.4L7.2 9.6H4Z" />
    <path d="M16 9.6l4.6 4.8M20.6 9.6L16 14.4" />
  </Svg>
);
export const BookIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 6.4c-1.7-1.3-4-1.9-7-1.8-.6 0-1 .5-1 1v11.6c0 .6.5 1 1.1 1 2.9-.2 5.2.4 6.9 1.6 1.7-1.2 4-1.8 6.9-1.6.6 0 1.1-.4 1.1-1V5.6c0-.5-.4-1-1-1-3-.1-5.3.5-7 1.8Z" />
    <path d="M12 6.4v13.4M6.6 9c1.1 0 2 .2 2.9.5M6.6 12.2c1.1 0 2 .2 2.9.5" />
  </Svg>
);
export const RecenterIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 8.6a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8Z" />
    <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3" />
  </Svg>
);
export const IslandIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 17.4c2.2-1.4 4.3-1.4 6.3 0 2 1.4 4.1 1.4 6.2 0 1.900-1.2 3.700-1.300 5.500-.4" />
    <path d="M6.2 15.2c1.300-2.900 3.300-4.400 6-4.400 2.600 0 4.500 1.400 5.800 4.200" />
    <path d="M12.200 10.800c.2-2.300-.3-4.300-1.400-6M10.800 4.800c-1.700-.4-3.200.1-4.300 1.400M10.800 4.800c1.600-.9 3.300-.800 5 .5M10.800 4.800c.3-1 .100-1.800-.500-2.500" />
  </Svg>
);
export const EyeOffIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12.200c2.300-3.700 5.300-5.500 9-5.500s6.700 1.800 9 5.500c-2.300 3.600-5.300 5.400-9 5.400s-6.700-1.800-9-5.400Z" />
    <path d="M4.400 4.600l15.200 14.800" />
  </Svg>
);
export const EyeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12.200c2.300-3.700 5.300-5.500 9-5.500s6.700 1.800 9 5.500c-2.300 3.600-5.300 5.400-9 5.400s-6.700-1.800-9-5.400Z" />
    <path d="M12 9.400a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400Z" />
  </Svg>
);
export const CloseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.200 6.400l11.600 11.400M17.800 6.200L6.200 17.800" />
  </Svg>
);
export const BellIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v2.200M12 5.200c-2.900 0-4.700 2.200-4.900 5.200l-.3 3.600c-.1 1.200-.7 2.200-1.800 2.900h14c-1.100-.7-1.700-1.700-1.800-2.900l-.3-3.600c-.2-3-2-5.200-4.900-5.200Z" />
    <path d="M10.400 19.400c.4.700 1 1 1.600 1s1.200-.3 1.600-1M14.200 9.400l-.9 2.200 1.200 1.400-.7 2" />
  </Svg>
);

/** The brothers, drawn by hand: Nori level and careful, Miso tilted and grinning. */
export function PandaFace({ twin, size = 44 }: { twin: TwinId; size?: number }) {
  const nori = twin === "nori";
  const scarf = nori ? "var(--teal)" : "var(--coral)";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <g
        transform={nori ? undefined : "rotate(-7 24 24)"}
        stroke="var(--ink)"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M9.500 13.600c-2.600-.6-4.900 1.300-4.900 3.900 0 2.200 1.500 3.900 3.600 4.200"
          fill="var(--ink)"
        />
        <path
          d="M38.500 13.600c2.600-.6 4.900 1.300 4.900 3.900 0 2.200-1.500 3.900-3.600 4.200"
          fill="var(--ink)"
        />
        <path
          d="M24 9.600c7.800 0 13.800 3.300 15.300 9.600 1.300 5.400.3 10.400-3.100 13.400-2.900 2.600-7.200 3.800-12.200 3.800s-9.300-1.200-12.200-3.800c-3.400-3-4.400-8-3.100-13.400C10.200 12.900 16.200 9.600 24 9.600Z"
          fill="var(--paper)"
        />
        <path
          d={
            nori
              ? "M13.400 21.600c1.300-2.600 4.300-3.500 6.100-2.100 1.700 1.400 1.300 4.500-.6 6.700-1.800 2.100-4.300 2.600-5.600 1.300-1.300-1.400-1.100-3.700.1-5.900Z"
              : "M12.900 22.400c.9-2.800 3.700-4.200 5.700-3.100 1.900 1.100 2 4.200.500 6.700-1.500 2.400-3.900 3.300-5.400 2.200-1.500-1.100-1.600-3.500-.800-5.800Z"
          }
          fill="var(--ink)"
        />
        <path
          d={
            nori
              ? "M34.600 21.600c-1.300-2.600-4.300-3.500-6.100-2.100-1.700 1.400-1.300 4.500.6 6.700 1.800 2.100 4.300 2.600 5.600 1.300 1.300-1.400 1.100-3.700-.1-5.900Z"
              : "M35.300 20.700c-1.500-2.500-4.500-3.200-6.200-1.700-1.600 1.500-1 4.600 1 6.600 2 2.100 4.500 2.400 5.700 1 1.200-1.400.8-3.800-.5-5.900Z"
          }
          fill="var(--ink)"
        />
        <circle
          cx={nori ? 17 : 16.6}
          cy={nori ? 22.8 : 23.2}
          r={1.25}
          fill="var(--paper)"
          stroke="none"
        />
        <circle
          cx={nori ? 31 : 31.6}
          cy={nori ? 22.8 : 22.4}
          r={1.25}
          fill="var(--paper)"
          stroke="none"
        />
        <path d="M22.300 27.700h3.400l-1.700 2.100-1.700-2.100Z" fill="var(--ink)" />
        {nori ? (
          <path
            d="M21.400 32.300c.9.700 1.700.7 2.600-.2.9.9 1.700.9 2.600.2"
            fill="none"
            strokeWidth={1.2}
          />
        ) : (
          <path
            d="M20.600 31.600c1 1.800 2.200 2.200 3.400.700 1.200 1.500 2.400 1.100 3.400-.700"
            fill="none"
            strokeWidth={1.2}
          />
        )}
        <path
          d={
            nori
              ? "M17.600 38.300h12.800L24 45.400l-6.400-7.100Z"
              : "M16.400 37.600l12.600 1.800-7.600 5.900-5-7.700Z"
          }
          fill={scarf}
        />
      </g>
    </svg>
  );
}

/** Chapter motifs for the journal. */
export function Motif({ kind, size = 40 }: { kind: Chapter["motif"]; size?: number }) {
  const common = {
    stroke: "var(--ink)",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  let body: ReactNode;
  switch (kind) {
    case "boat":
      body = (
        <>
          <path d="M8 30h32l-4.500 6.500H12.500L8 30Z" fill="var(--paper-deep)" {...common} />
          <path
            d="M24 30V9M24 10.500c6 2.500 9.500 7.500 10.500 15H24"
            fill="var(--saffron)"
            {...common}
          />
          <path
            d="M5 41c2.500-1.500 5-1.500 7.500 0s5 1.500 7.500 0 5-1.500 7.500 0 5 1.500 7.500 0 5-1.500 7.500 0"
            {...common}
          />
        </>
      );
      break;
    case "twins":
      body = (
        <>
          <circle cx={16} cy={24} r={8.5} fill="var(--paper)" {...common} />
          <circle cx={32} cy={24} r={8.5} fill="var(--paper)" {...common} />
          <path
            d="M10 17.500a2.600 2.600 0 1 1 3-2.800M38 17.500a2.600 2.600 0 1 0-3-2.800M22 17.500a2.600 2.600 0 1 0-3-2.800M26 17.500a2.600 2.600 0 1 1 3-2.800"
            fill="var(--ink)"
            {...common}
          />
          <path d="M12 33.500h8l-4 5-4-5Z" fill="var(--teal)" {...common} />
          <path d="M28 33.500h8l-4 5-4-5Z" fill="var(--coral)" {...common} />
          <path d="M13 24h.1M19 24h.1M29 24h.1M35 24h.1" {...common} strokeWidth={2.6} />
        </>
      );
      break;
    case "bell":
      body = (
        <>
          <path d="M10 8h22M24 8v6" {...common} />
          <path
            d="M24 14c-5.500 0-8.500 4-9 9.500l-.500 6c-.2 2-1.200 3.500-3 4.500h25c-1.800-1-2.800-2.500-3-4.500l-.500-6C32.500 18 29.500 14 24 14Z"
            fill="var(--saffron)"
            {...common}
          />
          <path d="M28 20.500l-1.800 4 2.300 2.500-1.500 4" {...common} />
          <path
            d="M21.500 37.500c.6 1.200 1.500 1.800 2.500 1.800s1.900-.6 2.500-1.800M38 17l3.500-1.500M39 22h3.500"
            {...common}
          />
        </>
      );
      break;
    case "sail":
      body = (
        <>
          <path d="M6 38L24 9l18 29H6Z" fill="var(--saffron)" {...common} />
          <path d="M24 9v29M18 38l6-10 6 10" fill="var(--paper-deep)" {...common} />
          <path d="M30 22h5v5h-5z" fill="var(--coral)" {...common} />
          <path
            d="M24 13v.1M24 17v.1M24 21v.1M24 25v.1"
            {...common}
            strokeWidth={2.4}
            stroke="var(--paper)"
          />
        </>
      );
      break;
    case "orange":
      body = (
        <>
          <circle cx={24} cy={27} r={12} fill="var(--coral)" {...common} />
          <path
            d="M24 15c-.5-3 .5-5.500 3-7M24 15c3.500-3.500 7-3.500 9.500-1.500-2.500 2.500-6 3-9.500 1.500Z"
            fill="var(--teal)"
            {...common}
          />
          <path
            d="M17 25c.5-3 2.500-5 5.500-5.500M9 9.500c2 .5 3 2 3 4M39 36c0 2-1 3.500-3 4"
            {...common}
          />
        </>
      );
      break;
    case "arches":
      body = (
        <>
          <path
            d="M7 38l3-22c.5-3.500 9.500-3.500 10.500 0l1.500 22h-5l-1-15h-3l-1 15H7Z"
            fill="var(--paper-deep)"
            {...common}
            transform="rotate(7 14 38)"
          />
          <path
            d="M41 38l-3-22c-.5-3.500-9.500-3.500-10.500 0L26 38h5l1-15h3l1 15h5Z"
            fill="var(--paper-deep)"
            {...common}
            transform="rotate(-7 34 38)"
          />
          <path d="M4 42c3-1.500 6-1.500 9 0s6 1.500 9 0 6-1.500 9 0 6 1.500 9 0" {...common} />
        </>
      );
      break;
    default:
      body = (
        <>
          <path d="M5 38L24 10l19 28H5Z" fill="var(--saffron)" {...common} />
          <path d="M17 38l7-11 7 11" fill="var(--ink)" {...common} />
          <path
            d="M33 6v9M33 9c-3 0-5 2-5.500 5h11C38 11 36 9 33 9Z"
            fill="var(--paper)"
            {...common}
          />
          <path d="M26 15.500l-2.500 1" {...common} />
        </>
      );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {body}
    </svg>
  );
}
