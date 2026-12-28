import React from "react";

function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          style={{
            background: "rgba(124, 92, 255, 0.14)",
            padding: "1px 5px",
            borderRadius: 4,
            fontSize: "0.9em",
            color: "#c4b5fd",
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function FormattedText({ text = "" }) {
  if (!text) return null;

  // Split out inline markdown tables if present on single or multiple lines
  const normalized = text
    .replace(/\|\s*\|/g, "|\n|")
    .replace(/:\s+\|/g, ":\n|");

  const lines = normalized.split("\n");
  const blocks = [];
  let tableBuffer = [];

  const flushTable = () => {
    if (tableBuffer.length >= 2) {
      const rows = tableBuffer
        .filter((l) => !/^\|[\s\-:|]+\|$/.test(l.trim()))
        .map((l) =>
          l
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim())
        );
      if (rows.length > 0) {
        blocks.push({ type: "table", rows });
      }
    } else {
      tableBuffer.forEach((l) => blocks.push({ type: "line", content: l }));
    }
    tableBuffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      tableBuffer.push(trimmed);
    } else {
      if (tableBuffer.length > 0) flushTable();
      if (trimmed) {
        blocks.push({ type: "line", content: trimmed });
      }
    }
  }
  if (tableBuffer.length > 0) flushTable();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {blocks.map((block, i) => {
        if (block.type === "table") {
          const [header, ...body] = block.rows;
          return (
            <div
              key={i}
              style={{
                overflowX: "auto",
                border: "1px solid var(--border-subtle)",
                borderRadius: 8,
                margin: "4px 0",
              }}
            >
              <table className="sf-table" style={{ fontSize: 12.5 }}>
                <thead>
                  <tr>
                    {header.map((h, j) => (
                      <th key={j} style={{ padding: "8px 10px" }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {body.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} style={{ padding: "8px 10px" }}>
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <div key={i} style={{ lineHeight: 1.55 }}>
            {renderInline(block.content)}
          </div>
        );
      })}
    </div>
  );
}
