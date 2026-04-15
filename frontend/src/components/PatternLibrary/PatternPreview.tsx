interface Props {
  polygon: [number, number][];
  color: string;
  size: number;
}

export default function PatternPreview({ polygon, color, size }: Props) {
  if (polygon.length < 3) return null;

  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;

  const pad = 8;
  const scaleX = (size - 2 * pad) / w;
  const scaleY = (size - 2 * pad) / h;
  const scale = Math.min(scaleX, scaleY);

  const pts = polygon
    .map((p) => `${pad + (p[0] - minX) * scale},${pad + (p[1] - minY) * scale}`)
    .join(" ");

  // Centroid for grain line
  const cx = pad + ((xs.reduce((a, b) => a + b, 0) / xs.length) - minX) * scale;
  const cy = pad + ((ys.reduce((a, b) => a + b, 0) / ys.length) - minY) * scale;

  return (
    <svg
      width={size}
      height={size}
      style={{ border: "1px solid #303030", borderRadius: 4, background: "#1a1a1a" }}
    >
      <polygon
        points={pts}
        fill={color + "66"}
        stroke={color}
        strokeWidth="1.5"
      />
      {/* Grain line (vertical arrow through centroid) */}
      <line x1={cx} y1={cy - 12} x2={cx} y2={cy + 12} stroke={color} strokeWidth="1" strokeDasharray="3,2" />
      <polygon
        points={`${cx},${cy - 14} ${cx - 3},${cy - 8} ${cx + 3},${cy - 8}`}
        fill={color}
      />
    </svg>
  );
}
