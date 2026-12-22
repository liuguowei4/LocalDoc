import type { Tool } from '@/lib/history'
import { sectionIcon, toolIcons } from './tools'

function ArtworkDefs() {
  return <defs>
    <linearGradient id="shine" x2=".35" y2="1"><stop stopColor="#fff" stopOpacity=".38"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
    <linearGradient id="paper" x1=".25" x2=".7" y2="1"><stop stopColor="white"/><stop offset="1" stopColor="#F1F6FF"/></linearGradient>
    <linearGradient id="blue" x1=".1" x2=".35" y2="1"><stop stopColor="#73AEFF"/><stop offset=".55" stopColor="#4986FF"/><stop offset="1" stopColor="#2454EF"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2=".33" y2="1"><stop stopColor="#BDDEFF"/><stop offset=".25" stopColor="#91BDFF"/><stop offset="1" stopColor="#4C88FF"/></linearGradient>
    <linearGradient id="purple" x1=".1" x2=".4" y2="1"><stop stopColor="#B7ADFF"/><stop offset=".55" stopColor="#9474FF"/><stop offset="1" stopColor="#6443DE"/></linearGradient>
    <linearGradient id="mint" x1=".2" x2=".6" y2="1"><stop stopColor="#87E8DD"/><stop offset=".5" stopColor="#43CEAE"/><stop offset="1" stopColor="#14A994"/></linearGradient>
    <linearGradient id="red" x1=".1" x2=".7" y2="1"><stop stopColor="#FF9192"/><stop offset=".32" stopColor="#FF646E"/><stop offset="1" stopColor="#F03751"/></linearGradient>
    <filter id="paperShadow" x="-60%" y="-60%" width="220%" height="230%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#143EAB" floodOpacity=".22"/>
    </filter>
    <filter id="folderShadow" x="-60%" y="-60%" width="220%" height="230%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#3460D9" floodOpacity=".24"/>
    </filter>
  </defs>
}

export function GraphicPalette() {
  return <svg className="absolute size-0" aria-hidden="true"><ArtworkDefs/></svg>
}

function Folder() {
  return <g transform="translate(86 9)" filter="url(#folderShadow)">
    <path d="M9 47a9 9 0 0 1 9-9h39q5 0 8 4l5 6h65q9 0 8 9l-5 65q-.5 9-11 9H26q-10 0-11-9Z" fill="url(#blue)" stroke="#4586FF" strokeWidth="1.6"/>
    <g transform="rotate(-13 68 74)">
      <rect x="32" y="15" width="73" height="96" rx="8" fill="#A2C6FF" stroke="#76A8FF"/>
      <rect x="34" y="16" width="69" height="94" rx="7" fill="url(#paper)" fillOpacity=".6"/>
    </g>
    <g transform="rotate(9 84 69)" filter="url(#paperShadow)">
      <path d="M41 15Q41 5 51 5h49l20 20v82H41Z" fill="url(#paper)" stroke="#C1D7FC" strokeWidth="1.3"/>
      <path d="M99 6v14q0 6 7 6h13" fill="#C9DEFF" stroke="#BFD7FF" />
      <path d="M54 41h49M54 50h41M54 59h46" stroke="#C8D9F7" strokeWidth="4" strokeLinecap="round"/>
      <rect x="52" y="16" width="37" height="18" rx="4.5" fill="url(#red)" />
      <text x="70.5" y="29" fontFamily="Arial,sans-serif" fontSize="12.4" textAnchor="middle" fontWeight="bold" letterSpacing=".3" fill="white">PDF</text>
    </g>
    <path d="M8 78q-1-10 10-10h47q6 0 11-6l3-4q4-5 10-5h50q11 0 9 10l-10 60q-1 9-11 9H27q-10 0-11-9Z" fill="url(#glass)" fillOpacity=".94" stroke="#5088FF" strokeWidth="1.3"/>
    <path d="M10 79q-1-9 9-9h45q8 0 13-6l4-5q4-4 10-4h48q9 0 7 8" stroke="#DEF2FF" strokeWidth="2" fill="none" strokeLinecap="round"/>
    <path d="M15 100Q78 107 145 73l-8 49q-1 9-11 9H27q-10 0-10-9" fill="#3875F7" opacity=".14"/>
    <path d="M76 111V84m-11 11 11-11 11 11" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
  </g>
}

export function MiniArt({tool}: {tool: Tool|'convert'}) {
  const Icon = tool==='convert'||tool==='compress' ? sectionIcon(tool) : toolIcons[tool]
  const colors = { compare:['#9baaff','#4854d4'],convert:['#79e9d9','#12a591'],compress:['#ff9784','#f24762'],toImages:['#ffc971','#f6842b'],toPdf:['#8ba8ff','#4e57e9'],ocr:['#79d3f4','#0080d8'],watermark:['#f8a0c5','#da4895'] }
  if(tool!=='pdf' && tool!=='images' && tool!=='redact'){
    const [light,deep]=colors[tool]
    return <svg className="mini-art shrink-0 overflow-visible" aria-hidden="true" viewBox="0 0 100 100">
      <g transform="rotate(-12 42 54)" filter="url(#paperShadow)">
        <rect x="12" y="11" width="60" height="72" rx="9" fill={light}/>
        <rect x="13.5" y="12" width="57" height="68" rx="8" fill="url(#paper)"/>
        <path d="M24 28h30M24 38h24M24 48h29M24 58h19" stroke={light} strokeWidth="4.2" strokeLinecap="round"/>
      </g>
      <g transform="rotate(8 62 58)" filter="url(#paperShadow)">
        <rect x="33" y="28" width="59" height="59" rx="16" fill={deep}/>
        <rect x="33" y="28" width="59" height="59" rx="16" fill="url(#shine)" stroke={light} strokeWidth="1.4"/>
        <Icon x="43" y="38" size="39" color="#fff" strokeWidth={2.1}/>
      </g>
    </svg>
  }
  return <svg viewBox="0 0 100 100" aria-hidden="true" className="mini-art shrink-0 overflow-visible">
    {tool === 'redact' ? <g>
      <g transform="rotate(-12 42 54)" filter="url(#paperShadow)">
        <rect x="14" y="13" width="58" height="72" rx="9" fill="#E6DEFF" stroke="#BBA6FF"/>
        <rect x="16" y="14" width="55" height="67" rx="8" fill="url(#paper)" />
        <path d="M27 30h29m-29 10h18m-18 10h28m-28 10h13" stroke="#C4B4FF" strokeWidth="4.6" strokeLinecap="round"/>
      </g>
      <g filter="url(#paperShadow)">
        <path d="M63 30q13 9 26 10v13q0 25-26 35-26-10-26-35V40q13-1 26-10" fill="url(#purple)" stroke="#977CF9" strokeWidth="2"/>
        <path d="M63 32q12 8 24 10v12" stroke="#D0C4FF" strokeWidth="1.6" fill="none"/>
        <path d="M52 57l8 8 15-16" stroke="white" strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      </g>
    </g> : tool === 'images' ? <g>
      <g transform="rotate(-12 45 44)" filter="url(#paperShadow)">
        <rect x="9" y="13" width="66" height="58" rx="9" fill="#86E4D6" stroke="#53CCB7"/>
        <rect x="11" y="14" width="62" height="53" rx="8" fill="url(#paper)" />
        <path d="M21 27h29" stroke="#81DDD2" strokeWidth="5" strokeLinecap="round"/>
      </g>
      <g transform="rotate(9 55 56)" filter="url(#paperShadow)">
        <rect x="22" y="26" width="68" height="58" rx="10" fill="url(#mint)" stroke="#34BFA8"/>
        <path d="M25 47V36q0-8 8-8h42" stroke="#B8F5E5" strokeWidth="1.7" fill="none"/>
        <circle cx="69" cy="42" r="6" fill="#F6FFFC"/>
        <path d="M30 68l14-17q3-3 6 0l17 21H34q-5 0-4-4" fill="#EBFFFC"/>
        <path d="m54 72 13-16q3-3 6 0l9 12q2 4-4 4" fill="#B2F8DF"/>
      </g>
    </g> : <g transform="translate(5 5) scale(.56) translate(-83 0)"><Folder/></g>}
  </svg>
}

export function UploadArt({tool}: {tool: Tool}) {
  return <div aria-hidden="true" className={'upload-art art-'+tool}>
    <svg viewBox="0 0 326 166" className="size-full overflow-visible">
      <path d="M110 114C66 118 24 107 25 85Q26 62 108 55M210 50c48-6 91 6 91 27s-54 38-92 37" stroke="currentColor" strokeDasharray="4 5" strokeWidth="1.5" opacity=".4" fill="none"/>
      <path d="m63 40 2.4 7.6L73 50l-7.6 2.4L63 60l-2.4-7.6L53 50l7.6-2.4ZM267 98l1.9 6.1L275 106l-6.1 2L267 114l-2-6-6-2 6-2Z" fill="currentColor" opacity=".83"/>
      <path d="M251 28v12m-6-6h12M77 119v9m-4.5-4.5h9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" opacity=".75"/>
      <circle cx="287" cy="53" r="3" fill="currentColor" opacity=".6"/><circle cx="44" cy="104" r="3.6" fill="currentColor" opacity=".48"/>
      {tool==='pdf' && <Folder/>}
    </svg>
    {tool!=='pdf' && <MiniArt tool={tool}/>}
  </div>
}

export function Scenery() {
  return <svg aria-hidden="true" viewBox="0 0 210 75" preserveAspectRatio="none" className="w-full">
    <path d="M0 46Q40 46 63 52Q91 60 135 39T210 23V75H0" fill="#DCEAFF"/>
    <path d="M0 37C75 34 127 84 210 39V75H0" fill="#C3DDFF"/>
    <path d="M0 67C100 63 143 45 210 34V75H0" fill="#ADCFFF"/>
    <path d="M0 52C76 38 131 77 210 53V75H0" fill="#8DB9FF" fillOpacity=".72"/>
    <path d="M23 19Q45 -1 74 24T135 20" stroke="#699EFE" strokeDasharray="3 3" fill="none"/>
    <g transform="rotate(-13 149 14)"><path d="m123 14 46-11-21 28-5-11Z" fill="#719FFF"/><path d="m143 20 26-17-31 15-1 11Z" fill="#426EE8"/><path d="m143 20-6 9 9-3" fill="#99C0FE"/></g>
  </svg>
}
