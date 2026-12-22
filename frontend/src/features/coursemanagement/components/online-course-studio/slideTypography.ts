export interface CardFonts {
  headingPt: number;
  bodyPt: number;
  footerPt: number;
  badgePt: number;
}

export interface StatTileFonts {
  metricPt: number;
  headingPt: number;
  bodyPt: number;
}

export interface CalloutFonts {
  headingPt: number;
  bodyPt: number;
}

export interface TableFonts {
  headerPt: number;
  cellPt: number;
}

export interface CardMetrics {
  id: string;
  boxH: number;
  fonts: CardFonts;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

function longestWordLength(text: string | null | undefined): number {
  if (!text || !text.trim()) return 0;
  let max = 0;
  for (const token of text.trim().split(/\s+/)) {
    if (token.length > max) max = token.length;
  }
  return max;
}

export function estimateWrappedLines(
  text: string | null | undefined,
  innerW: number,
  fontSize: number,
  bold: boolean,
): number {
  if (!text || !text.trim()) return 0;
  const charW = fontSize * (bold ? 0.58 : 0.54);
  const charsPerLine = Math.max(6, innerW / Math.max(1, charW));
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  let totalLines = 0;

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      totalLines += 0.5;
      continue;
    }
    const words = trimmed.split(/\s+/);
    let lineCount = 0;
    let currentLen = 0;
    for (const word of words) {
      const wLen = word.length;
      if (wLen > charsPerLine) {
        if (currentLen > 0) {
          lineCount += 1;
          currentLen = 0;
        }
        lineCount += Math.ceil(wLen / charsPerLine);
        continue;
      }
      if (currentLen === 0) {
        currentLen = wLen;
      } else if (currentLen + 1 + wLen <= charsPerLine) {
        currentLen += 1 + wLen;
      } else {
        lineCount += 1;
        currentLen = wLen;
      }
    }
    if (currentLen > 0) {
      lineCount += 1;
    }
    totalLines += Math.max(1, lineCount);
  }
  return totalLines;
}

export function fitCardTypography(
  boxW: number,
  boxH: number,
  hasBadge: boolean,
  narrow: boolean,
  heading: string,
  body: string,
  footer: string,
  bodyScale: number,
): CardFonts {
  const badgeSize = narrow ? 20 : 24;
  const innerW = Math.max(40, boxW - (hasBadge && !narrow ? badgeSize + 26 : 20));
  const innerH = Math.max(30, boxH - (hasBadge && narrow ? badgeSize + 22 : 14));

  const hasHeading = Boolean(heading && heading.trim());
  const hasBody = Boolean(body && body.trim());
  const hasFooter = Boolean(footer && footer.trim());
  const longestHeadWord = longestWordLength(heading);

  const maxBody = clamp(17.5 * bodyScale, 13, 22);
  const minBody = clamp(10.5 * bodyScale, 10, 15);

  for (let bodyPt = maxBody; bodyPt >= minBody - 0.001; bodyPt -= 0.5) {
    const headPt = roundHalf(bodyPt * 1.18);
    const footerPt = roundHalf(bodyPt);

    if (
      narrow &&
      hasHeading &&
      bodyPt > minBody + 1.5 &&
      longestHeadWord * headPt * 0.58 > innerW * 1.12
    ) {
      continue;
    }

    let totalH = 0;
    if (hasHeading) {
      totalH += estimateWrappedLines(heading, innerW, headPt, true) * headPt * 1.24 + 4;
    }
    if (hasBody) {
      totalH += estimateWrappedLines(body, innerW, bodyPt, false) * bodyPt * 1.38 + 3;
    }
    if (hasFooter) {
      totalH += estimateWrappedLines(footer, innerW, footerPt, true) * footerPt * 1.24 + 4;
    }

    if (totalH <= innerH * 0.88) {
      return {
        headingPt: headPt,
        bodyPt: roundHalf(bodyPt),
        footerPt,
        badgePt: roundHalf(clamp(bodyPt * 0.85, 10, 13.5)),
      };
    }
  }

  const fallbackBody = roundHalf(minBody);
  return {
    headingPt: roundHalf(fallbackBody * 1.18),
    bodyPt: fallbackBody,
    footerPt: fallbackBody,
    badgePt: roundHalf(clamp(fallbackBody * 0.85, 10, 13.5)),
  };
}

export function fitStatTileTypography(
  boxW: number,
  boxH: number,
  metric: string,
  heading: string,
  body: string,
  bodyScale: number,
): StatTileFonts {
  const innerW = Math.max(40, boxW - 16);
  const innerH = Math.max(26, boxH - 12);

  const metricText = metric && metric.trim() ? metric.trim() : "100%";
  const hasHeading = Boolean(heading && heading.trim());
  const hasBody = Boolean(body && body.trim());

  const maxMetric = clamp(27 * bodyScale, 18, 32);
  const minMetric = 11.5;

  for (let metricPt = maxMetric; metricPt >= minMetric - 0.001; metricPt -= 1) {
    if (metricText.length * metricPt * 0.62 > innerW && metricPt > minMetric) {
      continue;
    }
    const headPt = roundHalf(clamp(metricPt * 0.55, 9.5, 15.5));
    const bodyPt = roundHalf(clamp(metricPt * 0.48, 8.5, 13.5));

    let totalH = estimateWrappedLines(metricText, innerW, metricPt, true) * metricPt * 1.25;
    if (hasHeading) {
      totalH += estimateWrappedLines(heading, innerW, headPt, true) * headPt * 1.28 + 3;
    }
    if (hasBody) {
      totalH += estimateWrappedLines(body, innerW, bodyPt, false) * bodyPt * 1.32 + 3;
    }

    if (totalH <= innerH * 0.88) {
      return { metricPt: roundHalf(metricPt), headingPt: headPt, bodyPt };
    }
  }

  return { metricPt: minMetric, headingPt: 9.5, bodyPt: 8.5 };
}

export function fitCalloutTypography(
  boxW: number,
  boxH: number,
  heading: string,
  body: string,
  bodyScale: number,
  targetBodyPt?: number,
): CalloutFonts {
  const isNarrow = boxW < 340;
  const innerW = Math.max(40, boxW - (isNarrow ? 24 : 36));
  const innerH = Math.max(24, boxH - 10);

  const hasHeading = Boolean(heading && heading.trim());
  const hasBody = Boolean(body && body.trim());
  const combinedText =
    hasHeading && hasBody
      ? `${heading.trim()}: ${body.trim()}`
      : hasHeading
        ? heading.trim()
        : hasBody
          ? body.trim()
          : "";

  let maxBody = clamp(
    targetBodyPt && targetBodyPt > 0 ? targetBodyPt : 15.5 * bodyScale,
    13.5,
    20,
  );
  const minBody =
    isNarrow || boxH < 90
      ? clamp(9.5 * bodyScale, 9.5, 13)
      : clamp(12.5 * bodyScale, 12, 16);
  if (maxBody < minBody) {
    maxBody = minBody;
  }

  for (let bodyPt = maxBody; bodyPt >= minBody - 0.001; bodyPt -= 0.5) {
    const headPt = roundHalf(bodyPt);
    const totalH =
      isNarrow && hasHeading && hasBody
        ? estimateWrappedLines(heading, innerW, headPt, true) * headPt * 1.25 +
          estimateWrappedLines(body, innerW, bodyPt, false) * bodyPt * 1.3 +
          2
        : combinedText
          ? estimateWrappedLines(combinedText, innerW, bodyPt, false) * bodyPt * 1.26
          : bodyPt * 1.26;
    if (totalH <= innerH * 0.92) {
      return { headingPt: headPt, bodyPt: roundHalf(bodyPt) };
    }
  }

  const fallback = roundHalf(minBody);
  return { headingPt: fallback, bodyPt: fallback };
}

export function harmonizeCardTypography(cards: CardMetrics[]): Map<string, CardFonts> {
  const result = new Map<string, CardFonts>();
  if (!cards || cards.length === 0) return result;

  const tiers: CardMetrics[][] = [];
  for (const card of cards) {
    let matchedTier: CardMetrics[] | null = null;
    for (const tier of tiers) {
      const refH = tier[0].boxH;
      const minH = Math.min(refH, card.boxH);
      const maxH = Math.max(refH, card.boxH);
      if (maxH / Math.max(1, minH) <= 1.28) {
        matchedTier = tier;
        break;
      }
    }
    if (!matchedTier) {
      matchedTier = [];
      tiers.push(matchedTier);
    }
    matchedTier.push(card);
  }

  for (const tier of tiers) {
    if (tier.length < 2) {
      result.set(tier[0].id, tier[0].fonts);
      continue;
    }
    const minBody = Math.min(...tier.map((c) => c.fonts.bodyPt));
    const unifiedBody = roundHalf(minBody);
    const unified: CardFonts = {
      headingPt: roundHalf(unifiedBody * 1.18),
      bodyPt: unifiedBody,
      footerPt: unifiedBody,
      badgePt: roundHalf(clamp(unifiedBody * 0.85, 10, 13.5)),
    };
    for (const c of tier) {
      result.set(c.id, unified);
    }
  }
  return result;
}

export function resolveReferenceBodyPt(
  cardFonts: Iterable<CardFonts>,
  bodyScale: number,
): number {
  const values: number[] = [];
  for (const cf of cardFonts) {
    values.push(cf.bodyPt);
  }
  if (values.length === 0) {
    return roundHalf(15.5 * bodyScale);
  }
  values.sort((a, b) => a - b);
  const median = values[Math.floor(values.length / 2)];
  return roundHalf(clamp(median, 13.5 * bodyScale, 18.5 * bodyScale));
}

export function computeTableColumnPcts(
  headers: string[],
  rows: string[][],
): number[] {
  const maxRowCols = rows.reduce((acc, r) => Math.max(acc, r ? r.length : 0), 0);
  const cols = Math.max(headers.length, maxRowCols);
  if (cols <= 1) return [100];

  const weights: number[] = [];
  let totalRaw = 0;
  for (let c = 0; c < cols; c++) {
    let maxLen = 0;
    let sumLen = 0;
    let count = 0;
    if (c < headers.length && headers[c]) {
      const len = headers[c].trim().length;
      maxLen = Math.max(maxLen, len);
      sumLen += len;
      count++;
    }
    for (const row of rows) {
      if (row && c < row.length && row[c]) {
        const len = row[c].trim().length;
        maxLen = Math.max(maxLen, len);
        sumLen += len;
        count++;
      }
    }
    const avgLen = count > 0 ? sumLen / count : 8;
    const raw = Math.max(6, 0.6 * avgLen + 0.4 * maxLen);
    weights.push(raw);
    totalRaw += raw;
  }

  const minShare = 0.74 / cols;
  const maxShare = 1.45 / cols;
  const clamped = weights.map((w) => {
    const share = totalRaw > 0 ? w / totalRaw : 1 / cols;
    return clamp(share, minShare, maxShare);
  });
  const clampedSum = clamped.reduce((a, b) => a + b, 0);
  return clamped.map((w) => (w / clampedSum) * 100);
}

export function fitTableTypography(
  boxW: number,
  boxH: number,
  headers: string[],
  rows: string[][],
  bodyScale: number,
): TableFonts {
  const colPcts = computeTableColumnPcts(headers, rows);
  const cols = colPcts.length;
  const colInnerWidths = colPcts.map((pct) => Math.max(32, boxW * (pct / 100) - 16));

  const maxCell = clamp(14.5 * bodyScale, 11.5, 18);
  const minCell = clamp(8.5 * bodyScale, 8, 11.5);

  for (let cellPt = maxCell; cellPt >= minCell - 0.001; cellPt -= 0.5) {
    const headPt = roundHalf(cellPt * 1.07);
    let totalH = 0;

    if (headers.length > 0) {
      let maxHeaderLines = 1;
      for (let c = 0; c < cols; c++) {
        const h = c < headers.length ? headers[c] : "";
        maxHeaderLines = Math.max(
          maxHeaderLines,
          estimateWrappedLines(h, colInnerWidths[c] * 0.92, headPt, true),
        );
      }
      totalH += maxHeaderLines * headPt * 1.28 + 8;
    }

    for (const row of rows) {
      let maxRowLines = 1;
      for (let c = 0; c < cols; c++) {
        const val = row && c < row.length ? row[c] : "";
        maxRowLines = Math.max(
          maxRowLines,
          estimateWrappedLines(val, colInnerWidths[c] * 0.92, cellPt, c === 0),
        );
      }
      totalH += maxRowLines * cellPt * 1.3 + 7;
    }

    if (totalH <= boxH * 0.9) {
      return { headerPt: headPt, cellPt: roundHalf(cellPt) };
    }
  }

  return { headerPt: roundHalf(minCell * 1.07), cellPt: roundHalf(minCell) };
}

export function fitTitleFontSize(
  boxW: number,
  boxH: number,
  title: string,
  preferredPt: number,
): number {
  const maxPt = clamp(preferredPt > 0 ? preferredPt : 28, 18, 36);
  const minPt = 18;
  if (!title || !title.trim()) return maxPt;

  const innerW = Math.max(80, boxW - 12);
  const innerH = Math.max(24, boxH * 0.92);

  if (boxH < 88) {
    for (let pt = maxPt; pt >= 20 - 0.001; pt -= 0.5) {
      const lines = estimateWrappedLines(title, innerW, pt, true);
      if (lines <= 1 && pt * 1.22 <= innerH) {
        return roundHalf(pt);
      }
    }
  }

  for (let pt = maxPt; pt >= minPt - 0.001; pt -= 0.5) {
    const lines = estimateWrappedLines(title, innerW, pt, true);
    if (lines * pt * 1.22 <= innerH) {
      return roundHalf(pt);
    }
  }

  return minPt;
}
