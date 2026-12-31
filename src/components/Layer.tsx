import { useId } from 'react'
import type { LucideIcon } from 'lucide-react'

// A layer is drawn at its native aspect ratio even on short laptop displays.
export function Layer({ icon: Glyph }: { icon: LucideIcon }) {
  const id = useId()
  const face =
    'M11 40 74 8 Q80 5 86 8 L149 40 Q157 44 149 48 L86 80 Q80 83 74 80 L11 48 Q3 44 11 40Z'
  return (
    <svg className="layer" viewBox="0 0 160 100" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-side'}>
          <stop stopColor="currentColor" stopOpacity=".45" />
          <stop offset=".48" stopColor="currentColor" stopOpacity=".09" />
          <stop offset=".51" stopColor="currentColor" stopOpacity=".46" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".14" />
        </linearGradient>
        <linearGradient id={id + '-face'} x1="0" x2=".3" y2="1">
          <stop stopColor="currentColor" stopOpacity=".08" />
          <stop offset=".76" stopColor="currentColor" stopOpacity=".26" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".4" />
        </linearGradient>
        <path id={id + '-plate'} d={face} />
      </defs>
      <use
        href={'#' + id + '-plate'}
        y="14"
        fill="#09090b"
        stroke="currentColor"
        strokeOpacity=".44"
      />
      <g fill="#0b1115">
        <path id={id + '-rim'} d="M7 44H153V54Q153 56 149 58L86 90Q80 93 74 90L11 58Q7 56 7 54Z" />
      </g>
      <use
        href={'#' + id + '-rim'}
        fill={'url(#' + id + '-side)'}
        stroke="currentColor"
        strokeOpacity=".68"
      />
      <path
        d="m21 59 24 12m4 2 3 1.5m4 2 3 1.5M131 63l10-5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <use href={'#' + id + '-plate'} fill="#0b1014" />
      <use
        href={'#' + id + '-plate'}
        fill={'url(#' + id + '-face)'}
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <g stroke="currentColor" strokeWidth=".85" opacity=".58" strokeLinejoin="round">
        <path d="M18 44 80 13 142 44 80 75Z" strokeDasharray="1 3" />
        <path d="m46 30 9 4h6l9-5M114 30l-9 4h-6l-9-5M46 58l9-4h5l10 5m44-1-9-4h-5l-10 5M27 44h17l9-5h5m75 5h-17l-9-5h-5M33 49h21m73 0h-21" />
        <circle cx="58" cy="39" r="1.6" />
        <circle cx="102" cy="39" r="1.6" />
        <circle cx="80" cy="66" r="1.6" />
        <circle cx="80" cy="22" r="1.6" />
      </g>
      <Glyph x="65" y="29" width="30" height="30" strokeWidth="1.65" />
    </svg>
  )
}
