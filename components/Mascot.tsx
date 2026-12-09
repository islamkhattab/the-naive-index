/** Picks the pose for a zone. Decorative, aria-hidden SVG only (contracts/svg-art.md). */
import { poses } from "@/components/mascot/poses";
import type { ZoneId } from "@/lib/schema";

export type MascotProps = {
  zone: ZoneId;
  /** Pixel size, default 200. */
  size?: number;
  /** Page only: fill the parent's width as a square (the parent sets the size). */
  fluid?: boolean;
};

export function Mascot({ zone, size = 200, fluid = false }: MascotProps) {
  const Pose = poses[zone];
  return fluid ? (
    <div className="aspect-square w-full">
      <Pose />
    </div>
  ) : (
    <div style={{ width: size, height: size }} className="max-w-full">
      <Pose />
    </div>
  );
}
