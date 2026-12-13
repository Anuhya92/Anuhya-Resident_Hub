/** Illustration of the building with the resident's own flat highlighted (7 floors × 4 flats). */
export function HeroArt({ flat, label }: { flat: number | null; label: string }) {
  const cols = [152, 186, 220, 254];
  const floor = flat ? Math.floor(flat / 100) : 0;
  const pos = flat ? (flat % 100) - 1 : -1;
  const lit = new Set(["0-2", "1-0", "2-3", "4-2", "5-1"]);
  const windows = [];
  for (let r = 0; r < 7; r++) {
    for (let j = 0; j < 4; j++) {
      const isMine = flat !== null && r === 7 - floor && j === pos;
      if (isMine) continue;
      windows.push(<rect key={`${r}-${j}`} className={lit.has(`${r}-${j}`) ? "hl" : "hw"} x={cols[j]} y={54 + r * 22} width={18} height={13} rx={2} />);
    }
  }
  const myX = pos >= 0 ? cols[pos] : 0;
  const myY = 54 + (7 - floor) * 22;
  const pillLeft = pos < 2;
  return (
    <svg className="hero-art" viewBox="0 0 420 220" role="img" aria-label={label}>
      <circle className="hs" cx={362} cy={46} r={18} />
      <g className="hc">
        <ellipse cx={74} cy={44} rx={30} ry={10} />
        <ellipse cx={94} cy={37} rx={20} ry={10} />
        <ellipse cx={318} cy={88} rx={24} ry={8} />
      </g>
      <rect className="hg" x={0} y={206} width={420} height={14} />
      <polygon className="hb2" points="134,46 296,46 286,30 144,30" />
      <rect className="hb2" x={262} y={17} width={10} height={16} />
      <rect className="hb" x={140} y={46} width={150} height={160} />
      <rect className="hb2" x={140} y={46} width={150} height={5} />
      {windows}
      {flat !== null && pos >= 0 && floor >= 1 && (
        <>
          <rect className="hl" x={myX} y={myY} width={18} height={13} rx={2} stroke="var(--brand)" strokeWidth={2} />
          <g transform={`translate(${pillLeft ? 60 : 292} ${myY - 4})`}>
            <rect className="hbr" x={0} y={0} width={78} height={20} rx={10} />
            <text x={39} y={14} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff" fontFamily="Inter Variable, Inter, sans-serif">Flat {flat}</text>
          </g>
          <path d={pillLeft ? `M128 ${myY + 6}H${myX - 2}` : `M${myX + 20} ${myY + 6}H300`} stroke="var(--brand)" strokeWidth={1.5} fill="none" />
        </>
      )}
      <rect className="hb2" x={205} y={188} width={14} height={18} rx={2} />
      <rect className="hw" x={207} y={190} width={10} height={16} rx={1} opacity={0.6} />
      <g>
        <rect className="htr" x={86} y={170} width={6} height={36} />
        <circle className="ht" cx={89} cy={160} r={22} />
        <circle className="ht" cx={74} cy={176} r={14} />
        <circle className="ht" cx={104} cy={174} r={15} />
      </g>
      <g>
        <rect className="htr" x={338} y={176} width={5} height={30} />
        <circle className="ht" cx={340} cy={166} r={18} />
        <circle className="ht" cx={354} cy={180} r={11} />
      </g>
    </svg>
  );
}
