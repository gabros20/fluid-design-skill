// fluid-design 3.0.0 · GENERATED from fluid.config.json (frame mode, frame 1680×1050, phone 390) — do not edit. Run `fluid generate`.

export type FluidToken = 'text-display' | 'text-heading' | 'text-stat' | 'text-title' | 'text-lead' | 'text-body' | 'text-small' | 'space-section' | 'space-block' | 'space-gap' | 'space-card'
export type FluidName = FluidToken | 'gutter' | 'screen' | 'k'

export declare const MODE: 'frame' | 'range' | 'static'
export declare const FRAME: Readonly<{ width: number; height: number }>
export declare const PHONE: Readonly<{ width: number }>
export declare const TABLET: Readonly<{ width: number; from: number }> | null
export declare const DESKTOP_FROM: number
export declare const DESKTOP_QUERY: string
export declare const PHONE_QUERY: string
export declare const TOKENS: readonly FluidToken[]

/** A token's current value in px where `el` is (default: the root). */
export declare function px(name: FluidName, el?: Element): number
/** `n` drawn px at the current scale. */
export declare function k(n: number, el?: Element): number
