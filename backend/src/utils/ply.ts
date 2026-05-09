export type Point3 = { x: number; y: number; z: number };

export function parsePlyAsciiVertices(content: string): Point3[] {
  const lines = content.split(/\r?\n/);
  let vertexCount = 0;
  let headerEnd = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("element vertex ")) {
      vertexCount = Number(line.split(/\s+/).at(-1) ?? "0");
    }
    if (line === "end_header") {
      headerEnd = i;
      break;
    }
  }
  if (headerEnd < 0 || vertexCount <= 0) return [];

  const vertices: Point3[] = [];
  for (let i = headerEnd + 1; i < lines.length && vertices.length < vertexCount; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith("#")) continue;
    const [x, y, z] = raw.split(/\s+/).slice(0, 3).map(Number);
    if ([x, y, z].some((v) => Number.isNaN(v))) continue;
    vertices.push({ x, y, z });
  }
  return vertices;
}

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

