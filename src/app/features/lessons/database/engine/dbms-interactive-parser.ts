import type {
  ContentBlock,
  FlowDiagramEdge,
  FlowDiagramGroup,
  FlowDiagramNode,
  FlowNodeShape,
  InlineRun,
  Scene,
  SceneQuiz,
  Table,
  VisualFlowDiagram
} from "../database-types.ts";

function normalizeBreakTags(text: string): string {
  return String(text || "").replace(/<br\s*\/?>/gi, "\n");
}

function stripInlineMarkdown(text: string): string {
  return normalizeBreakTags(text)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s*\n\s*/g, " — ")
    .trim();
}

export function parseInlineRuns(text: string): InlineRun[] {
  const source = normalizeBreakTags(text);
  const runs: InlineRun[] = [];
  const pattern = /\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*|\n/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ kind: "text", text: source.slice(lastIndex, match.index) });
    }
    if (match[0] === "\n") {
      runs.push({ kind: "br", text: "" });
    } else if (match[1] !== undefined) {
      runs.push({ kind: "strong", text: match[1] });
    } else if (match[2] !== undefined) {
      runs.push({ kind: "code", text: match[2] });
    } else if (match[3] !== undefined) {
      runs.push({ kind: "em", text: match[3] });
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < source.length) {
    runs.push({ kind: "text", text: source.slice(lastIndex) });
  }
  return runs.length ? runs : [{ kind: "text", text: source }];
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.includes("-")) return false;
  const cells = splitPipeRow(trimmed);
  return cells.length > 0 && cells.every(cell => /^:?-{2,}:?$/.test(cell.trim()));
}

function splitPipeRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map(cell => cell.trim());
}

function parseMarkdownTable(lines: string[]): Table {
  const headerCells = splitPipeRow(lines[0]).map(stripInlineMarkdown);
  const rows: string[][] = [];
  for (let i = 2; i < lines.length; i++) {
    const rowCells = splitPipeRow(lines[i]).map(stripInlineMarkdown);
    while (rowCells.length < headerCells.length) rowCells.push("");
    rows.push(rowCells.slice(0, headerCells.length));
  }
  return { columns: headerCells, rows };
}

export function parseContentMarkdown(markdown: string): ContentBlock[] {
  const lines = String(markdown || "").split(/\r?\n/);
  const blocks: ContentBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Heading (### / ## / #)
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({ kind: "heading", text: stripInlineMarkdown(headingMatch[2]) });
      i++;
      continue;
    }

    // Markdown pipe table
    if (trimmed.startsWith("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const tableLines = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      blocks.push({ kind: "table", table: parseMarkdownTable(tableLines) });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ kind: "blockquote", runs: parseInlineRuns(quoteLines.join("\n")) });
      continue;
    }

    // Ordered list (allow blank lines between items as seen in Lesson 3)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: InlineRun[][] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) {
          let look = i + 1;
          while (look < lines.length && !lines[look].trim()) look++;
          if (look < lines.length && /^\d+\.\s+/.test(lines[look].trim())) {
            i = look;
            continue;
          }
          break;
        }
        const m = /^\d+\.\s+(.+)$/.exec(cur);
        if (m) {
          items.push(parseInlineRuns(m[1]));
          i++;
          continue;
        }
        break;
      }
      blocks.push({ kind: "list", ordered: true, items });
      continue;
    }

    // Unordered list (allow blank lines between items)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: InlineRun[][] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) {
          let look = i + 1;
          while (look < lines.length && !lines[look].trim()) look++;
          if (look < lines.length && /^[-*]\s+/.test(lines[look].trim())) {
            i = look;
            continue;
          }
          break;
        }
        const m = /^[-*]\s+(.+)$/.exec(cur);
        if (m) {
          items.push(parseInlineRuns(m[1]));
          i++;
          continue;
        }
        break;
      }
      blocks.push({ kind: "list", ordered: false, items });
      continue;
    }

    // Paragraph (stop before heading, table, blockquote, or list item)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (!cur) break;
      if (/^(#{1,6})\s+/.test(cur)) break;
      if (cur.startsWith(">")) break;
      if (/^\d+\.\s+/.test(cur)) break;
      if (/^[-*]\s+/.test(cur)) break;
      if (cur.startsWith("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) break;
      paraLines.push(cur);
      i++;
    }
    if (paraLines.length) {
      blocks.push({ kind: "paragraph", runs: parseInlineRuns(paraLines.join("\n")) });
    }
  }

  return blocks;
}

function parseNodeToken(token: string): { id: string; label?: string; shape?: FlowNodeShape } | null {
  const t = token.trim();
  if (!t) return null;

  // Cylinder: ID[("label")]
  let m = /^([A-Za-z_][A-Za-z0-9_]*)\[\(\s*"([^"]*)"\s*\)\]$/.exec(t);
  if (m) return { id: m[1], label: m[2], shape: "cylinder" };

  // Double-rect (Weak Entity): ID[["label"]]
  m = /^([A-Za-z_][A-Za-z0-9_]*)\[\[\s*"([^"]*)"\s*\]\]$/.exec(t);
  if (m) return { id: m[1], label: m[2], shape: "double-rect" };

  // Diamond (Decision / Relationship): ID{"label"}
  m = /^([A-Za-z_][A-Za-z0-9_]*)\{\s*"([^"]*)"\s*\}$/.exec(t);
  if (m) return { id: m[1], label: m[2], shape: "diamond" };

  // Standard rect: ID["label"]
  m = /^([A-Za-z_][A-Za-z0-9_]*)\[\s*"([^"]*)"\s*\]$/.exec(t);
  if (m) return { id: m[1], label: m[2], shape: "rect" };

  // Bare node ID reference
  m = /^([A-Za-z_][A-Za-z0-9_]*)$/.exec(t);
  if (m) return { id: m[1] };

  return null;
}

function ensureNode(
  map: Map<string, FlowDiagramNode>,
  order: string[],
  parsed: { id: string; label?: string; shape?: FlowNodeShape },
  groupId?: string
): FlowDiagramNode {
  let node = map.get(parsed.id);
  if (!node) {
    const rawLabel = parsed.label ?? parsed.id;
    node = {
      id: parsed.id,
      shape: parsed.shape ?? "rect",
      lines: normalizeBreakTags(rawLabel).split("\n").map(s => s.trim()).filter(Boolean),
      groupId
    };
    map.set(parsed.id, node);
    order.push(parsed.id);
  } else {
    if (parsed.label !== undefined) {
      node.lines = normalizeBreakTags(parsed.label).split("\n").map(s => s.trim()).filter(Boolean);
    }
    if (parsed.shape !== undefined) {
      node.shape = parsed.shape;
    }
    if (groupId && !node.groupId) {
      node.groupId = groupId;
    }
  }
  return node;
}

function splitEdgeLine(line: string): Array<{ segment: string; connector?: { arrow: "-->" | "<-->" | "---"; label?: string } }> {
  const parts: Array<{ segment: string; connector?: { arrow: "-->" | "<-->" | "---"; label?: string } }> = [];
  // Match arrow connectors outside quotes
  const re = /(<-->|-->|---)(?:\|"([^"]*)"\|)?/g;
  let inQuotes = false;
  let lastIndex = 0;
  let i = 0;

  while (i < line.length) {
    if (line[i] === '"') {
      inQuotes = !inQuotes;
      i++;
      continue;
    }
    if (!inQuotes) {
      re.lastIndex = i;
      const m = re.exec(line);
      if (m && m.index === i) {
        const segment = line.slice(lastIndex, i).trim();
        parts.push({
          segment,
          connector: {
            arrow: m[1] as "-->" | "<-->" | "---",
            ...(m[2] !== undefined ? { label: normalizeBreakTags(m[2]).replace(/\n/g, " ") } : {})
          }
        });
        i = re.lastIndex;
        lastIndex = i;
        continue;
      }
    }
    i++;
  }
  const tail = line.slice(lastIndex).trim();
  if (tail || parts.length) {
    parts.push({ segment: tail });
  }
  return parts;
}

export function parseMermaidFlowchart(source: string | null | undefined): VisualFlowDiagram | null {
  if (!source || typeof source !== "string") return null;
  const lines = source.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return null;

  const header = /^flowchart\s+(LR|TD|TB|RL)/i.exec(lines[0]);
  if (!header) return null;
  const rawDir = header[1].toUpperCase();
  const direction: "LR" | "TD" = rawDir === "LR" || rawDir === "RL" ? "LR" : "TD";

  const nodeMap = new Map<string, FlowDiagramNode>();
  const nodeOrder: string[] = [];
  const edges: FlowDiagramEdge[] = [];
  const groups: FlowDiagramGroup[] = [];
  let activeGroup: FlowDiagramGroup | null = null;

  for (let idx = 1; idx < lines.length; idx++) {
    const line = lines[idx];
    if (line === "end") {
      activeGroup = null;
      continue;
    }
    const sgMatch = /^subgraph\s+([A-Za-z_][A-Za-z0-9_]*)\s*\[\s*"([^"]*)"\s*\]$/.exec(line);
    if (sgMatch) {
      activeGroup = { id: sgMatch[1], title: sgMatch[2], nodeIds: [] };
      groups.push(activeGroup);
      continue;
    }

    const parts = splitEdgeLine(line);
    if (parts.length === 1) {
      const single = parseNodeToken(parts[0].segment);
      if (single) {
        ensureNode(nodeMap, nodeOrder, single, activeGroup?.id);
        if (activeGroup && !activeGroup.nodeIds.includes(single.id)) {
          activeGroup.nodeIds.push(single.id);
        }
      }
      continue;
    }

    // Handle chained edges: A --- R --- B
    let prevNode: FlowDiagramNode | null = null;
    let pendingConnector: { arrow: "-->" | "<-->" | "---"; label?: string } | undefined;
    for (const part of parts) {
      const parsed = parseNodeToken(part.segment);
      if (parsed) {
        const curNode = ensureNode(nodeMap, nodeOrder, parsed, activeGroup?.id);
        if (activeGroup && !activeGroup.nodeIds.includes(curNode.id)) {
          activeGroup.nodeIds.push(curNode.id);
        }
        if (prevNode && pendingConnector) {
          edges.push({
            from: prevNode.id,
            to: curNode.id,
            arrow: pendingConnector.arrow,
            label: pendingConnector.label,
            groupId: activeGroup?.id
          });
        }
        prevNode = curNode;
      }
      pendingConnector = part.connector;
    }
  }

  if (!nodeOrder.length) return null;
  const nodes = nodeOrder.map(id => nodeMap.get(id)!);
  return { direction, nodes, edges, groups };
}

interface RawStep {
  id: string;
  stepNumber?: number;
  title: string;
  contentMarkdown?: string;
  visualDiagramMermaid?: string | null;
  quiz?: ReadonlyArray<{
    id: string;
    questionAr: string;
    options: readonly string[];
    correctIndex: number;
    explanationAr: string;
  }>;
  hints?: readonly string[];
}

export function buildInteractiveChapterScenes(
  lesson: { id: string; title: string; summary?: string },
  steps: readonly RawStep[]
): Scene[] {
  return steps.map((step, index): Scene => {
    const quizzes: SceneQuiz[] = (step.quiz ?? []).map(q => ({
      id: q.id,
      question: stripInlineMarkdown(q.questionAr),
      options: q.options.map(opt => stripInlineMarkdown(opt)),
      correct: q.correctIndex,
      explanation: stripInlineMarkdown(q.explanationAr)
    }));
    const firstQuiz = quizzes[0];
    const stepNo = step.stepNumber ?? index + 1;
    return {
      id: step.id,
      kind: "choice",
      clause: ["خطوة " + stepNo, "Step " + stepNo],
      tables: [],
      prompt: step.title,
      blocks: parseContentMarkdown(step.contentMarkdown ?? ""),
      diagram: parseMermaidFlowchart(step.visualDiagramMermaid),
      quizzes,
      options: firstQuiz ? firstQuiz.options.map(opt => [opt, opt] as [string, string]) : [["متابعة", "Continue"]],
      correct: firstQuiz ? firstQuiz.correct : 0,
      hint: step.hints?.[0] ? [step.hints[0], step.hints[0]] : undefined,
      detail: step.hints?.[1] ? [step.hints[1], step.hints[1]] : undefined,
      effect: firstQuiz ? [firstQuiz.explanation, firstQuiz.explanation] : undefined
    };
  });
}
