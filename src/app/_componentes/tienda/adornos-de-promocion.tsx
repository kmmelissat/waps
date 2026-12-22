import { paletaDeAdornos } from "../paleta";

type Estilo = React.CSSProperties;

function conRetraso(retraso: number, giro = 0): Estilo {
  return { "--retraso": `${retraso}ms`, "--giro": `${giro}deg` } as Estilo;
}

export function Destello({ className, color, retraso = 0 }: { readonly className: string; readonly color: string; readonly retraso?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`destello pointer-events-none absolute fill-current ${color} ${className}`} style={conRetraso(retraso)}>
      <path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12C6.4 11.2 11.2 6.4 12 0Z" />
    </svg>
  );
}

export function Confeti({ className, color, giro, retraso = 0 }: { readonly className: string; readonly color: string; readonly giro: number; readonly retraso?: number }) {
  return <span aria-hidden="true" className={`deriva pointer-events-none absolute block rounded-full bg-current ${color} ${className}`} style={conRetraso(retraso, giro)} />;
}

export function Garabato({ className, color }: { readonly className: string; readonly color: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 24" fill="none" className={`pointer-events-none absolute stroke-current ${color} ${className}`} strokeWidth="5" strokeLinecap="round">
      <path d="M4 14c10-14 18 14 28 0s18 14 28 0 18 14 28 0 18 14 28 0" />
    </svg>
  );
}

export function Anillo({ className, color }: { readonly className: string; readonly color: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" className={`girar pointer-events-none absolute stroke-current ${color} ${className}`} strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round">
      <circle cx="50" cy="50" r="48" />
    </svg>
  );
}

export function Puntos({ className, color }: { readonly className: string; readonly color: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute text-current ${color} ${className} [background-image:radial-gradient(currentColor_1.6px,transparent_1.8px)] [background-size:18px_18px]`}
    />
  );
}

export function Regalo({ className, retraso = 0 }: { readonly className: string; readonly retraso?: number }) {
  const r = paletaDeAdornos.regalo;
  return (
    <svg aria-hidden="true" viewBox="0 0 220 220" className={`deriva pointer-events-none absolute ${className}`} style={conRetraso(retraso, -6)}>
      <ellipse cx="110" cy="206" rx="78" ry="9" className={r.sombra} opacity="0.35" />
      <path d="M32 96h156v100a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12Z" className={r.cuerpo} />
      <path d="M32 96h78v112H44a12 12 0 0 1-12-12Z" className={r.franja} opacity="0.55" />
      <path d="M22 70a10 10 0 0 1 10-10h156a10 10 0 0 1 10 10v28H22Z" className={r.tapa} />
      <rect x="96" y="60" width="28" height="148" className={r.cinta} />
      <path d="M110 60C84 58 52 52 58 30s44-10 52 30Z" className={r.cinta} />
      <path d="M110 60c26-2 58-8 52-30s-44-10-52 30Z" className={r.cinta} opacity="0.92" />
      <circle cx="110" cy="62" r="11" className={r.cinta} />
    </svg>
  );
}

export function Sello({ className, tono, giro, lineas }: { readonly className: string; readonly tono: keyof typeof paletaDeAdornos.sello; readonly giro: number; readonly lineas: readonly [string, string] }) {
  return (
    <span
      aria-hidden="true"
      className={`deriva pointer-events-none absolute flex size-[104px] flex-col items-center justify-center rounded-full text-center leading-[1.05] font-bold shadow-[0_14px_30px_-12px_rgb(0_0_0/0.45)] ring-4 ring-white/70 lg:size-[124px] ${paletaDeAdornos.sello[tono]} ${className}`}
      style={conRetraso(300, giro)}
    >
      <span className="text-[12px] tracking-wide uppercase lg:text-[13px]">{lineas[0]}</span>
      <span className="mt-0.5 text-[22px] tracking-[-0.03em] lg:text-[26px]">{lineas[1]}</span>
    </span>
  );
}

export function Rayas({ className }: { readonly className: string }) {
  return <span aria-hidden="true" className={`pointer-events-none absolute [background-image:repeating-linear-gradient(135deg,rgb(255_255_255/0.16)_0_14px,transparent_14px_30px)] ${className}`} />;
}
