import { useRef, useState, useCallback } from "react";
import { Stage, Layer, Rect, Line, Text as KText, Arrow, Group } from "react-konva";
import { Button, Space, Tooltip, Badge, Typography } from "antd";
import {
  ZoomInOutlined, ZoomOutOutlined, AimOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { NestResult, Placement } from "../../types";

const { Text } = Typography;

// Display scale: 1 cm = PIXELS_PER_CM pixels at 100% zoom
const PIXELS_PER_CM = 4;
const SELVEDGE_COLOR = "#ff4d4f22";
const FABRIC_COLOR = "#1a2a1a";
const GRID_COLOR = "#1f2f1f";

interface Props {
  result: NestResult;
  canvasWidth?: number;
  canvasHeight?: number;
}

export default function MarkerCanvas({ result, canvasWidth = 900, canvasHeight = 600 }: Props) {
  const { t, i18n } = useTranslation();
  const stageRef = useRef<import("konva/lib/Stage").default>(null);

  const [scale, setScale] = useState(1.0);
  const [offset, setOffset] = useState({ x: 20, y: 20 });
  const [hovered, setHovered] = useState<string | null>(null);

  const { placements, usable_width_cm, total_length_cm } = result;

  const fabricPxW = usable_width_cm * PIXELS_PER_CM * scale;
  const fabricPxH = total_length_cm * PIXELS_PER_CM * scale;

  const zoomIn = () => setScale((s) => Math.min(s * 1.3, 8));
  const zoomOut = () => setScale((s) => Math.max(s / 1.3, 0.1));
  const resetView = () => { setScale(1.0); setOffset({ x: 20, y: 20 }); };

  const handleWheel = useCallback((e: import("konva/lib/types").KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const oldScale = scale;
    const pointer = stage.getPointerPosition()!;
    const mousePointTo = {
      x: (pointer.x - offset.x) / oldScale,
      y: (pointer.y - offset.y) / oldScale,
    };
    const newScale = e.evt.deltaY < 0 ? oldScale * 1.1 : oldScale / 1.1;
    const clamped = Math.max(0.1, Math.min(8, newScale));
    setScale(clamped);
    setOffset({
      x: pointer.x - mousePointTo.x * clamped,
      y: pointer.y - mousePointTo.y * clamped,
    });
  }, [scale, offset]);

  // Grid lines every 10cm
  const gridLines: JSX.Element[] = [];
  for (let x = 0; x <= usable_width_cm; x += 10) {
    const px = offset.x + x * PIXELS_PER_CM * scale;
    gridLines.push(
      <Line key={`gx${x}`} points={[px, offset.y, px, offset.y + fabricPxH]}
        stroke={GRID_COLOR} strokeWidth={x % 50 === 0 ? 0.8 : 0.3} />
    );
  }
  for (let y = 0; y <= total_length_cm; y += 10) {
    const py = offset.y + y * PIXELS_PER_CM * scale;
    gridLines.push(
      <Line key={`gy${y}`} points={[offset.x, py, offset.x + fabricPxW, py]}
        stroke={GRID_COLOR} strokeWidth={y % 50 === 0 ? 0.8 : 0.3} />
    );
  }

  const renderPiece = (p: Placement, idx: number) => {
    const key = `${p.piece_id}-${p.instance}`;
    const isHovered = hovered === key;
    const pts = p.polygon_json.flatMap(([cx, cy]) => [
      offset.x + cx * PIXELS_PER_CM * scale,
      offset.y + cy * PIXELS_PER_CM * scale,
    ]);

    // Centroid
    const cxAvg = offset.x + (p.polygon_json.reduce((s, c) => s + c[0], 0) / p.polygon_json.length) * PIXELS_PER_CM * scale;
    const cyAvg = offset.y + (p.polygon_json.reduce((s, c) => s + c[1], 0) / p.polygon_json.length) * PIXELS_PER_CM * scale;

    const hex = p.color.replace("#", "");
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);

    const name = i18n.language === "zh" && p.name_zh ? p.name_zh : p.name_en;
    const label = `${name}#${p.instance + 1}`;
    const fontSize = Math.max(6, Math.min(11, 9 * scale));

    return (
      <Group key={key}>
        <Line
          points={pts}
          closed
          fill={`rgba(${r},${g},${b},${isHovered ? 0.55 : 0.35})`}
          stroke={p.color}
          strokeWidth={isHovered ? 1.5 : 0.8}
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

  return (
    <div>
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
        <Text style={{ color: "#888", fontSize: 12 }}>
          {t("canvas.fabric")}: {usable_width_cm}cm × {total_length_cm.toFixed(1)}cm
          &nbsp;|&nbsp; {placements.length} {t("canvas.piece")}s &nbsp;|&nbsp; zoom: {(scale * 100).toFixed(0)}%
        </Text>
      </Space>

      <div
        style={{
          border: "1px solid #303030",
          borderRadius: 6,
          overflow: "hidden",
          background: "#0a0a0a",
          cursor: "grab",
        }}
      >
        <Stage
          ref={stageRef}
          width={canvasWidth}
          height={canvasHeight}
          draggable
          onWheel={handleWheel}
          onDragEnd={(e) => {
            const s = e.target as import("konva/lib/Stage").default;
            setOffset({ x: s.x(), y: s.y() });
            s.position({ x: 0, y: 0 });
          }}
        >
          <Layer>
            {/* Fabric background */}
            <Rect
              x={offset.x}
              y={offset.y}
              width={fabricPxW}
              height={fabricPxH}
              fill={FABRIC_COLOR}
              stroke="#2d4a2d"
              strokeWidth={1}
            />
            {gridLines}

            {/* Pieces */}
            {placements.map((p, i) => renderPiece(p, i))}

            {/* Ruler labels every 50cm */}
            {Array.from({ length: Math.floor(usable_width_cm / 50) + 1 }, (_, i) => i * 50).map((x) => (
              <KText
                key={`rx${x}`}
                x={offset.x + x * PIXELS_PER_CM * scale - 10}
                y={offset.y - 14}
                text={`${x}cm`}
                fontSize={9}
                fill="#555"
              />
            ))}
            {Array.from({ length: Math.floor(total_length_cm / 50) + 1 }, (_, i) => i * 50).map((y) => (
              <KText
                key={`ry${y}`}
                x={offset.x - 34}
                y={offset.y + y * PIXELS_PER_CM * scale - 5}
                text={`${y}cm`}
                fontSize={9}
                fill="#555"
              />
            ))}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
