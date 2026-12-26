import type { CSSProperties, ReactNode } from 'react'
import type { PieceRenderObject } from 'react-chessboard'

/**
 * Власний набір дерев'яних фігур у стилі Стаунтона: світлі — самшит, темні — горіх.
 * Намальований з нуля (SVG, 45×45), тож без сторонніх ліцензій.
 */

type Side = 'w' | 'b'

interface Wood {
  light: string
  mid: string
  dark: string
  edge: string
  detail: string
}

const WOOD: Record<Side, Wood> = {
  w: { light: '#fbefcf', mid: '#e5c98d', dark: '#b98f55', edge: '#5a3b1a', detail: '#8a6232' },
  b: { light: '#9a6a46', mid: '#62391f', dark: '#33190b', edge: '#140803', detail: '#1d0e05' },
}

/** Загальна основа: цоколь і «галтель» — однакові для всіх фігур. */
const base = (fill: string) => (
  <>
    <path d="M13 36c1-2.4 3-3.4 4.6-3.8h9.8c1.6.4 3.6 1.4 4.6 3.8z" fill={fill} />
    <path
      d="M10 40.8h25a1.6 1.6 0 0 0 1.6-1.6v-1.1a2.1 2.1 0 0 0-2.1-2.1h-24a2.1 2.1 0 0 0-2.1 2.1v1.1a1.6 1.6 0 0 0 1.6 1.6z"
      fill={fill}
    />
  </>
)

function shapes(kind: string, fill: string): ReactNode {
  switch (kind) {
    case 'P':
      return (
        <>
          {base(fill)}
          <path d="M19.6 19.6c0 4.2-1 8.2-4.6 13h15c-3.6-4.8-4.6-8.8-4.6-13z" fill={fill} />
          <ellipse cx="22.5" cy="19.6" rx="6.3" ry="1.9" fill={fill} />
          <circle cx="22.5" cy="13" r="5.4" fill={fill} />
        </>
      )
    case 'R':
      return (
        <>
          {base(fill)}
          <path d="M16.6 19 15 33h15l-1.6-14z" fill={fill} />
          <rect x="13.4" y="16.6" width="18.2" height="2.8" rx="1" fill={fill} />
          <path d="M14.2 17V8.8h3.7v2.6h2.9V8.8h3.4v2.6h2.9V8.8h3.7V17z" fill={fill} />
        </>
      )
    case 'B':
      return (
        <>
          {base(fill)}
          <path d="M18.6 21c0 5-1 8.2-4.2 12h16.2c-3.2-3.8-4.2-7-4.2-12z" fill={fill} />
          <ellipse cx="22.5" cy="21" rx="6.5" ry="1.9" fill={fill} />
          <ellipse cx="22.5" cy="14.2" rx="4.9" ry="6.9" fill={fill} />
          <circle cx="22.5" cy="6.3" r="2.1" fill={fill} />
        </>
      )
    case 'Q':
      return (
        <>
          {base(fill)}
          <path d="M17.6 21c-.2 5-1.4 8.6-4.8 12h19.4c-3.4-3.4-4.6-7-4.8-12z" fill={fill} />
          <ellipse cx="22.5" cy="21" rx="7.4" ry="2" fill={fill} />
          <path d="M15.2 20.2 12.4 9.6l5 4.8 2.2-7.2 2.9 6.2 2.9-6.2 2.2 7.2 5-4.8-2.8 10.6z" fill={fill} />
          <circle cx="12.4" cy="8.6" r="1.7" fill={fill} />
          <circle cx="19.6" cy="6.3" r="1.7" fill={fill} />
          <circle cx="25.4" cy="6.3" r="1.7" fill={fill} />
          <circle cx="32.6" cy="8.6" r="1.7" fill={fill} />
        </>
      )
    case 'K':
      return (
        <>
          {base(fill)}
          <path d="M17.6 21.6c-.2 4.8-1.4 8.4-4.8 11.8h19.4c-3.4-3.4-4.6-7-4.8-11.8z" fill={fill} />
          <ellipse cx="22.5" cy="21.6" rx="7.4" ry="2" fill={fill} />
          <path d="M15.4 20.4c-1.4-6 1.4-10.6 7.1-10.6s8.5 4.6 7.1 10.6z" fill={fill} />
          <rect x="21" y="2.6" width="3" height="9" rx="0.8" fill={fill} />
          <rect x="18.2" y="5.2" width="8.6" height="3" rx="0.8" fill={fill} />
        </>
      )
    default:
      // Кінь: профіль голови, що дивиться ліворуч, із гривою вздовж шиї
      return (
        <>
          {base(fill)}
          <path
            d="M31 33.4C32.2 26 32.6 18 27.6 11L27.2 5.2l-4 3.8C19 8.8 15.4 11.8 12.9 16.4 11.4 19.2 9.2 21.4 8.8 23.6c-.3 2 1.7 3 3.7 2.3 1.7-.6 3-2 4.6-2.8 1.8 1.4 1.4 3-.6 4.5-2.6 2-4.2 3.6-4.6 5.8z"
            fill={fill}
          />
        </>
      )
  }
}

function details(kind: string, wood: Wood): ReactNode {
  const line = { stroke: wood.detail, strokeWidth: 0.6, fill: 'none', strokeLinecap: 'round' as const }
  const gloss = { fill: '#fff', opacity: 0.22 }
  switch (kind) {
    case 'P':
      return (
        <>
          <ellipse cx="20.6" cy="11.4" rx="1.7" ry="2.4" {...gloss} />
          <path d="M16.2 32.6c1.4-1.2 2.4-1.2 3 0" {...line} />
        </>
      )
    case 'R':
      return (
        <>
          <path d="M14.2 17H31" {...line} />
          <path d="M16 33.2h13" {...line} />
          <rect x="15.2" y="9.8" width="1.4" height="6" rx="0.7" {...gloss} />
        </>
      )
    case 'B':
      return (
        <>
          <path d="M21.4 10.4l4.4 4.6" stroke={wood.detail} strokeWidth="1.1" strokeLinecap="round" fill="none" />
          <ellipse cx="20.4" cy="12.4" rx="1.2" ry="3.6" {...gloss} />
          <path d="M16.4 32.6c1.4-1.2 2.4-1.2 3 0" {...line} />
        </>
      )
    case 'Q':
      return (
        <>
          <path d="M15.6 18.4h13.8" {...line} />
          <ellipse cx="19" cy="13" rx="1" ry="3" {...gloss} />
          <path d="M15 32.6c1.4-1.2 2.4-1.2 3 0" {...line} />
        </>
      )
    case 'K':
      return (
        <>
          <path d="M16.4 18.2h12.2" {...line} />
          <ellipse cx="19.6" cy="14.4" rx="1.1" ry="2.8" {...gloss} />
          <rect x="21.7" y="3.4" width="0.9" height="6.4" rx="0.45" {...gloss} />
          <path d="M15 32.6c1.4-1.2 2.4-1.2 3 0" {...line} />
        </>
      )
    default:
      return (
        <>
          {/* грива: короткі зарубки вздовж задньої лінії шиї */}
          <path d="M27.2 7.4l1.6 2.6M28.6 11.2l2 2.2M29.6 15.2l2.1 1.6M30.4 19.4l2 1.1M30.9 23.6l1.8.5" {...line} strokeWidth={0.9} />
          <path d="M25.4 8.6c1.6 1.6 2.6 3 3 5" {...line} />
          {/* вухо */}
          <path d="M24.2 8.8l.9-3 1.6 3.2z" fill={wood.detail} opacity="0.55" />
          {/* око, ніздря, рот */}
          <circle cx="16.4" cy="15.6" r="1.15" fill={wood.edge} />
          <ellipse cx="10.2" cy="22.4" rx="0.8" ry="0.55" fill={wood.edge} transform="rotate(-25 10.2 22.4)" />
          <path d="M9.6 24.3c1.2.5 2.6.3 3.6-.5" {...line} />
          {/* вилиця й блік на чолі */}
          <path d="M15.2 18.6c2 .2 3.4 1.2 4 3" {...line} />
          <path d="M23.4 11.4c-2.6.2-5.2 2.2-7 5.2" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <path d="M17 33c.8-3.4 3-5.4 5.4-7.2" {...line} />
        </>
      )
  }
}

function makePiece(side: Side, kind: string) {
  const wood = WOOD[side]
  const id = `wood-${side}`
  return function WoodPiece(props?: { fill?: string; square?: string; svgStyle?: CSSProperties }) {
    return (
      <svg viewBox="0 0 45 45" style={props?.svgStyle} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={wood.dark} />
            <stop offset="0.3" stopColor={wood.light} />
            <stop offset="0.62" stopColor={wood.mid} />
            <stop offset="1" stopColor={wood.dark} />
          </linearGradient>
        </defs>
        <g stroke={wood.edge} strokeWidth="0.9" strokeLinejoin="round">
          {shapes(kind, `url(#${id})`)}
        </g>
        {details(kind, wood)}
      </svg>
    )
  }
}

export const woodPieces: PieceRenderObject = {}
for (const side of ['w', 'b'] as const) {
  for (const kind of ['P', 'R', 'N', 'B', 'Q', 'K']) {
    woodPieces[`${side}${kind}`] = makePiece(side, kind)
  }
}
