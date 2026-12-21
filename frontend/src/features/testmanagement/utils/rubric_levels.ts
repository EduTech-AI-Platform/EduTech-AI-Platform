/** Mức đánh giá của tiêu chí rubric: chỉ hướng dẫn người chấm, điểm vẫn nhập bằng số. */
export interface RubricLevel { label: string; minScore: number; maxScore: number; description: string }
export interface RubricLevelDTO { levelId?: string; displayOrder?: number; label: string; minScore: number; maxScore: number; description?: string | null }

const MAX_LEVELS = 5;
const round2 = (value: number) => Math.round(value * 100) / 100;
const hasAtMostTwoDecimals = (value: number) => Math.abs(round2(value) - value) < 1e-9;

/** Mức chứa điểm (biên tính cả hai đầu); điểm rơi vào khoảng trống giữa hai mức thì không có mức nào. */
export function levelForScore(levels: RubricLevel[], score: number): RubricLevel | undefined {
  if (!Number.isFinite(score)) return undefined;
  return levels.find(level => score >= level.minScore && score <= level.maxScore);
}

/** Bộ 3 mức mẫu 0–40% / 40–75% / 75–100%; trừ 0.01 để hai mức không chồng lấn tại ranh giới. */
export function defaultLevels(max: number): RubricLevel[] {
  const a = round2(0.4 * max);
  const b = round2(0.75 * max);
  return [
    { label: "Not yet", minScore: 0, maxScore: round2(a - 0.01), description: "" },
    { label: "Meets", minScore: a, maxScore: round2(b - 0.01), description: "" },
    { label: "Excellent", minScore: b, maxScore: max, description: "" },
  ];
}

/** Cùng quy tắc và thông báo với RubricScoreValidator ở assessment-service. */
export function levelErrors(levels: RubricLevel[], criterionMax: number): string[] {
  if (!levels.length) return [];
  if (levels.length < 2 || levels.length > MAX_LEVELS) return ["A criterion needs 0 or 2 to 5 levels"];
  const errors = new Set<string>();
  const labels = new Set<string>();
  let rangesValid = true;
  for (const level of levels) {
    const label = level.label.trim();
    if (!label || label.length > 100) errors.add("Level label is required and must not exceed 100 characters");
    else if (labels.has(label.toLowerCase())) errors.add("Level labels must be unique within a criterion");
    else labels.add(label.toLowerCase());
    if (level.description.length > 2000) errors.add("Level description must not exceed 2000 characters");
    const valid = [level.minScore, level.maxScore].every(score => Number.isFinite(score) && score >= 0 && score <= criterionMax && hasAtMostTwoDecimals(score));
    if (!valid) { errors.add("Level score must be between 0 and the criterion maximum with at most 2 decimal places"); rangesValid = false; }
    else if (level.minScore > level.maxScore) { errors.add("Level minimum must not exceed its maximum"); rangesValid = false; }
  }
  if (rangesValid) {
    const sorted = [...levels].sort((left, right) => left.minScore - right.minScore);
    if (sorted.some((level, index) => index > 0 && level.minScore <= sorted[index - 1].maxScore)) errors.add("Level ranges must not overlap");
    else {
      if (sorted[0].minScore !== 0) errors.add("The lowest level must start at 0");
      if (sorted[sorted.length - 1].maxScore !== criterionMax) errors.add("The highest level must end at the criterion maximum");
    }
  }
  return [...errors];
}

export function mapLevelsFromApi(levels?: RubricLevelDTO[] | null): RubricLevel[] {
  return [...(levels ?? [])]
    .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0))
    .map(level => ({ label: level.label, minScore: Number(level.minScore), maxScore: Number(level.maxScore), description: level.description ?? "" }));
}

const LEVEL_FIELD = /^rubricCriteria\[(\d+)\]\.levels/;

/** Lỗi server tại `rubricCriteria[i].levels…`: chỉ rõ tiêu chí và nơi sửa (form câu hỏi không sửa được mức). */
export function describeLevelFieldError(field: string, message: string): string | undefined {
  const match = LEVEL_FIELD.exec(field);
  if (!match) return undefined;
  return `Criterion ${Number(match[1]) + 1} performance levels: ${message.replace(/\.$/, "")}. Update the levels in Rubric management.`;
}
