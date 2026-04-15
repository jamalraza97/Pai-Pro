import { useRef, useState, useCallback } from "react";
import {
  Stage, Layer, Rect, Line, Text as KText, Arrow, Group,
} from "react-konva";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  Button, Space, Tooltip, Typography, Tag, Divider,
} from "antd";
import {
  ZoomInOutlined, ZoomOutOutlined, AimOutlined, DownloadOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { NestResult, Placement } from "../../types";
import type { Fabric } from "../../types";
import { useStore } from "../../store";
import {
  cmToDisplay, mToDisplayLength, widthLabel, lengthLabel, rulerSteps,
} from "../../utils/units";

const { Text } = Typography;

// Display scale: 1 cm = PIXELS_PER_CM pixels at 100% zoom
const PIXELS_PER_CM   = 4;
const FABRIC_COLOR    = "#1a2a1a";
const GRID_COLOR      = "#1f2f1f";
const SELVEDGE_COLOR  = "rgba(255,77,79,0.12)";
const SELVEDGE_BORDER = "rgba(255,77,79,0.4)";

interface Props {
  result: NestResult;
  fabric?: Fabric;       // for selvedge info
  canvasWidth?: number;
  canvasHeight?: number;
}

export default function MarkerCanvas({
  result,
  fabric,
  canvasWidth  = 900,
  canvasHeight = 600,
}: Props) {
  const { t, i18n } = useTranslation();
  const stageRef = useRef<KonvaStage | null>(null);
  const { unitSystem } = useStore();

  const [scale,   setScale]   = useState(1.0);
  const [offset,  setOffset]  = useState({ x: 20, y: 20 });
  const [hovered, setHovered] = useState<string | null>(null);

  const { placements, usable_width_cm, total_length_cm, efficiency_pct, total_material_m } = result;

  // Selvedge from fabric prop
  const selvedgeCm = fabric
    ? (fabric.total_width_cm - fabric.usable_width_cm) / 2
    : 0;
  const totalWidthCm = fabric ? fabric.total_width_cm : usable_width_cm;

  const fabricPxW      = usable_width_cm * PIXELS_PER_CM * scale;
  const fabricPxH      = total_length_cm * PIXELS_PER_CM * scale;
  const selvedgePxW    = selvedgeCm       * PIXELS_PER_CM * scale;
  const totalFabricPxW = totalWidthCm     * PIXELS_PER_CM * scale;

  const zoomIn    = () => setScale((s) => Math.min(s * 1.3, 8));
  const zoomOut   = () => setScale((s) => Math.max(s / 1.3, 0.1));
  const resetView = () => { setScale(1.0); setOffset({ x: 20, y: 20 }); };

  const handleWheel = useCallback(
    (e: KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const oldScale = scale;
      const pointer  = stage.getPointerPosition()!;
      const mousePointTo = {
        x: (pointer.x - offset.x) / oldScale,
        y: (pointer.y - offset.y) / oldScale,
      };
      const newScale = e.evt.deltaY < 0 ? oldScale * 1.1 : oldScale / 1.1;
      const clamped  = Math.max(0.1, Math.min(8, newScale));
      setScale(clamped);
      setOffset({
        x: pointer.x - mousePointTo.x * clamped,
        y: pointer.y - mousePointTo.y * clamped,
      });
    },
    [scale, offset],
  );

  // ── PNG export ────────────────────────────────────────────────────────────────
  const handleDownloadPng = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const uri = stage.toDataURL({ mimeType: "image/png", pixelRatio: 2 });
    const link = document.createElement("a");
    link.download = `marker-run-${result.run_id}.png`;
    link.href = uri;
    link.click();
  };

  // ── ruler / grid ─────────────────────────────────────────────────────────────
  const { minorCm, majorCm } = rulerSteps(unitSystem);
  const wLabel = widthLabel(unitSystem);
  const lLabel = lengthLabel(unitSystem);

  const gridLines: JSX.Element[] = [];

  // vertical lines (X axis)
  for (let x = 0; x <= usable_width_cm; x += minorCm) {
    const px = offset.x + x * PIXELS_PER_CM * scale;
    gridLines.push(
      <Line
        key={`gx${x}`}
        points={[px, offset.y, px, offset.y + fabricPxH]}
        stroke={GRID_COLOR}
        strokeWidth={x % majorCm < 0.001 ? 0.8 : 0.3}
      />,
    );
  }
  // horizontal lines (Y axis)
  for (let y = 0; y <= total_length_cm; y += minorCm) {
    const py = offset.y + y * PIXELS_PER_CM * scale;
    gridLines.push(
      <Line
        key={`gy${y}`}
        points={[offset.x, py, offset.x + fabricPxW, py]}
        stroke={GRID_COLOR}
        strokeWidth={y % majorCm < 0.001 ? 0.8 : 0.3}
      />,
    );
  }

  // ── piece renderer ────────────────────────────────────────────────────────────
  const renderPiece = (p: Placement) => {
    const key       = `${p.piece_id}-${p.instance}`;
    const isHovered = hovered === key;
    const pts       = p.polygon_json.flatMap(([cx, cy]) => [
      offset.x + cx * PIXELS_PER_CM * scale,
      offset.y + cy * PIXELS_PER_CM * scale,
    ]);

    const cxAvg =
      offset.x +
      (p.polygon_json.reduce((s, c) => s + c[0], 0) / p.polygon_json.length) *
        PIXELS_PER_CM *
        scale;
    const cyAvg =
      offset.y +
      (p.polygon_json.reduce((s, c) => s + c[1], 0) / p.polygon_json.length) *
        PIXELS_PER_CM *
        scale;

    const hex = p.color.replace("#", "");
    const r   = parseInt(hex.slice(0, 2), 16);
    const g   = parseInt(hex.slice(2, 4), 16);
    const b   = parseInt(hex.slice(4, 6), 16);

    const name      = i18n.language === "zh" && p.name_zh ? p.name_zh : p.name_en;
    const label     = `${name}#${p.instance + 1}`;
    const fontSize  = Math.max(6, Math.min(11, 9 * scale));

    return (
      <Group key={key}>
        <Line
          points={pts}
          closed
          fill={`rgba(${r},${g},${b},${isHovered ? 0.6 : 0.38})`}
          stroke={p.color}
          strokeWidth={isHovered ? 1.8 : 0.9}
          onMouseEnter={() => setHovered(key)}
          onMouseLeave={() => setHovered(null)}
        />
        {scale > 0.5 && (
          <>
            {/* Grain line arrow */}
            <Arrow
              points={[cxAvg, cyAvg + 8 * scale, cxAvg, cyAvg - 8 * scale]}
              fill={p.color}
              stroke={p.color}
              strokeWidth={0.6}
              pointerLength={4}
              pointerWidth={3}
            />
            {/* Piece label */}
            <KText
              x={cxAvg - 30}
              y={cyAvg - fontSize / 2}
              text={label}
              fontSize={fontSize}
              fill="#fff"
              align="center"
              width={60}
              listening={false}
            />
          </>
        )}
      </Group>
    );
  };

  // ── ruler label steps in display unit ────────────────────────────────────────
  const xRulerStepCm = majorCm;
  const yRulerStepCm = majorCm;

  // ── unique piece types for legend ─────────────────────────────────────────────
  const pieceCounts: Record<number, number> = {};
  placements.forEach((p) => { pieceCounts[p.piece_id] = (pieceCounts[p.piece_id] ?? 0) + 1; });

  const legendPieces = Array.from(
    new Map(
      placements.map((p) => {
        const name = i18n.language === "zh" && p.name_zh ? p.name_zh : p.name_en;
        return [p.piece_id, { name, color: p.color, pieceId: p.piece_id }];
      }),
    ).values(),
  );

  // ── stats numbers ─────────────────────────────────────────────────────────────
  const displayWidth  = cmToDisplay(usable_width_cm, unitSystem).toFixed(1);
  const displayLength = mToDisplayLength(total_length_cm / 100, unitSystem).toFixed(2);
  const displayTotal  = mToDisplayLength(total_material_m, unitSystem).toFixed(3);
  const effColor      = efficiency_pct >= 85 ? "#52c41a" : efficiency_pct >= 75 ? "#faad14" : "#ff4d4f";

  return (
    <div>
      {/* ── toolbar ─────────────────────────────────────────────────────────── */}
      <Space style={{ marginBottom: 8 }} wrap>
        <Tooltip title={t("canvas.zoomIn")}>
          <Button icon={<ZoomInOutlined />} onClick={zoomIn} size="small" />
        </Tooltip>
        <Tooltip title={t("canvas.zoomOut")}>
          <Button icon={<ZoomOutOutlined />} onClick={zoomOut} size="small" />
        </Tooltip>
        <Tooltip title={t("canvas.resetView")}>
          <Button icon={<AimOutlined />} onClick={resetView} size="small" />
        </Tooltip>
        <Tooltip title={t("units.downloadPng")}>
          <Button icon={<DownloadOutlined />} onClick={handleDownloadPng} size="small">
            PNG
          </Button>
        </Tooltip>

        <Divider type="vertical" style={{ borderColor: "#333" }} />

        {/* Stats bar */}
        <Text style={{ color: "#888", fontSize: 12 }}>
          {t("canvas.fabric")}: {displayWidth} {wLabel} × {displayLength} {lLabel}
        </Text>
        <Text style={{ color: "#888", fontSize: 12 }}>
          | {placements.length} {t("canvas.piece")}s
        </Text>
        <Text style={{ color: effColor, fontSize: 12, fontWeight: 600 }}>
          | {efficiency_pct.toFixed(1)}% {t("report.efficiency")}
        </Text>
        <Text style={{ color: "#1677ff", fontSize: 12, fontWeight: 600 }}>
          | {t("nesting.totalMaterial")}: {displayTotal} {lLabel}
        </Text>
        <Text style={{ color: "#555", fontSize: 11 }}>
          | zoom: {(scale * 100).toFixed(0)}%
        </Text>
      </Space>

      {/* ── canvas ──────────────────────────────────────────────────────────── */}
      <div
        style={{
          border:       "1px solid #303030",
          borderRadius: 6,
          overflow:     "hidden",
          background:   "#0a0a0a",
          cursor:       "grab",
        }}
      >
        <Stage
          ref={stageRef}
          width={canvasWidth}
          height={canvasHeight}
          draggable
          onWheel={handleWheel}
          onDragEnd={(e) => {
            const s = e.target as KonvaStage;
            setOffset({ x: s.x(), y: s.y() });
            s.position({ x: 0, y: 0 });
          }}
        >
          <Layer>
            {/* ── total fabric (incl. selvedge) background ───────────────── */}
            {selvedgeCm > 0 && (
              <Rect
                x={offset.x - selvedgePxW}
                y={offset.y}
                width={totalFabricPxW}
                height={fabricPxH}
                fill="#111"
                stroke="#333"
                strokeWidth={0.5}
              />
            )}

            {/* ── selvedge overlays ────────────────────────────────────────── */}
            {selvedgeCm > 0 && (
              <>
                {/* left selvedge */}
                <Rect
                  x={offset.x - selvedgePxW}
                  y={offset.y}
                  width={selvedgePxW}
                  height={fabricPxH}
                  fill={SELVEDGE_COLOR}
                  stroke={SELVEDGE_BORDER}
                  strokeWidth={0.5}
                />
                {/* right selvedge */}
                <Rect
                  x={offset.x + fabricPxW}
                  y={offset.y}
                  width={selvedgePxW}
                  height={fabricPxH}
                  fill={SELVEDGE_COLOR}
                  stroke={SELVEDGE_BORDER}
                  strokeWidth={0.5}
                />
                {/* selvedge label (left side) */}
                {scale > 0.5 && (
                  <KText
                    x={offset.x - selvedgePxW}
                    y={offset.y + 4}
                    text={t("units.selvedge")}
                    fontSize={8}
                    fill="#ff4d4f88"
                    rotation={90}
                  />
                )}
              </>
            )}

            {/* ── usable fabric background ──────────────────────────────────── */}
            <Rect
              x={offset.x}
              y={offset.y}
              width={fabricPxW}
              height={fabricPxH}
              fill={FABRIC_COLOR}
              stroke="#2d4a2d"
              strokeWidth={1}
            />

            {/* ── grid ─────────────────────────────────────────────────────── */}
            {gridLines}

            {/* ── pieces ───────────────────────────────────────────────────── */}
            {placements.map((p) => renderPiece(p))}

            {/* ── X ruler labels ───────────────────────────────────────────── */}
            {Array.from(
              { length: Math.floor(usable_width_cm / xRulerStepCm) + 1 },
              (_, i) => i * xRulerStepCm,
            ).map((xCm) => {
              const displayVal = cmToDisplay(xCm, unitSystem).toFixed(unitSystem === "imperial" ? 1 : 0);
              return (
                <KText
                  key={`rx${xCm}`}
                  x={offset.x + xCm * PIXELS_PER_CM * scale - 12}
                  y={offset.y - 14}
                  text={`${displayVal}${wLabel}`}
                  fontSize={9}
                  fill="#555"
                />
              );
            })}

            {/* ── Y ruler labels ───────────────────────────────────────────── */}
            {Array.from(
              { length: Math.floor(total_length_cm / yRulerStepCm) + 1 },
              (_, i) => i * yRulerStepCm,
            ).map((yCm) => {
              const displayVal = mToDisplayLength(yCm / 100, unitSystem).toFixed(
                unitSystem === "imperial" ? 2 : 2,
              );
              return (
                <KText
                  key={`ry${yCm}`}
                  x={offset.x - (selvedgeCm > 0 ? selvedgePxW + 38 : 38)}
                  y={offset.y + yCm * PIXELS_PER_CM * scale - 5}
                  text={`${displayVal}${lLabel}`}
                  fontSize={9}
                  fill="#555"
                />
              );
            })}

            {/* ── width dimension annotation ────────────────────────────────── */}
            {scale > 0.4 && (
              <>
                <Line
                  points={[
                    offset.x, offset.y - 22,
                    offset.x + fabricPxW, offset.y - 22,
                  ]}
                  stroke="#1677ff44"
                  strokeWidth={1}
                />
                <KText
                  x={offset.x + fabricPxW / 2 - 30}
                  y={offset.y - 32}
                  text={`← ${displayWidth} ${wLabel} →`}
                  fontSize={9}
                  fill="#1677ff88"
                  align="center"
                  width={60}
                />
              </>
            )}
          </Layer>
        </Stage>
      </div>

      {/* ── legend ──────────────────────────────────────────────────────────── */}
      <div
        style={{
          marginTop:    12,
          padding:      "10px 14px",
          background:   "#141414",
          border:       "1px solid #303030",
          borderRadius: 6,
        }}
      >
        <Text style={{ color: "#888", fontSize: 12, display: "block", marginBottom: 8 }}>
          {t("units.legend")}
        </Text>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {legendPieces.map(({ name, color, pieceId }) => (
            <div
              key={pieceId}
              style={{
                display:    "flex",
                alignItems: "center",
                gap:        6,
                background: "#1f1f1f",
                borderRadius: 4,
                padding:    "4px 10px",
                border:     `1px solid ${color}44`,
              }}
            >
              <div
                style={{
                  width:        12,
                  height:       12,
                  borderRadius: 2,
                  background:   color,
                  flexShrink:   0,
                }}
              />
              <Text style={{ fontSize: 12, color: "#ccc" }}>{name}</Text>
              <Tag
                style={{
                  margin:       0,
                  fontSize:     11,
                  lineHeight:   "16px",
                  padding:      "0 5px",
                  background:   `${color}22`,
                  border:       `1px solid ${color}66`,
                  color:        color,
                }}
              >
                ×{pieceCounts[pieceId] ?? 0}
              </Tag>
            </div>
          ))}

          {selvedgeCm > 0 && (
            <div
              style={{
                display:    "flex",
                alignItems: "center",
                gap:        6,
                background: "#1f1f1f",
                borderRadius: 4,
                padding:    "4px 10px",
                border:     "1px solid rgba(255,77,79,0.3)",
              }}
            >
              <div
                style={{
                  width:        12,
                  height:       12,
                  borderRadius: 2,
                  background:   "rgba(255,77,79,0.3)",
                  border:       "1px solid rgba(255,77,79,0.6)",
                  flexShrink:   0,
                }}
              />
              <Text style={{ fontSize: 12, color: "#ff4d4f99" }}>
                {t("canvas.selvedge")}: {cmToDisplay(selvedgeCm, unitSystem).toFixed(1)} {wLabel} × 2
              </Text>
            </div>
          )}

          {/* Efficiency badge */}
          <div
            style={{
              marginLeft:   "auto",
              display:      "flex",
              alignItems:   "center",
              gap:          8,
            }}
          >
            <Text style={{ fontSize: 12, color: "#888" }}>{t("units.markerStats")}:</Text>
            <Tag color={efficiency_pct >= 85 ? "green" : efficiency_pct >= 75 ? "orange" : "red"}>
              {efficiency_pct.toFixed(1)}% {t("report.efficiency")}
            </Tag>
            <Tag color="blue">
              {t("nesting.totalMaterial")}: {displayTotal} {lLabel}
            </Tag>
          </div>
        </div>
      </div>
    </div>
  );
}

