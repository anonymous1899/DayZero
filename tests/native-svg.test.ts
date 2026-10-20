import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("the native island SVG contains no raw text children", () => {
  const file = ts.createSourceFile(
    "Island.tsx",
    readFileSync("src/Island.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const invalid: number[] = [];
  function visit(node: ts.Node, inSvg = false) {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText(file);
      // SVG text must be inside a dedicated SVG text component.
      if (tag === "SvgText") return;
      inSvg = inSvg || tag === "Svg";
    }
    if (
      inSvg &&
      ((ts.isJsxText(node) && node.getText(file).trim()) ||
        (ts.isJsxExpression(node) &&
          node.expression &&
          ts.isStringLiteral(node.expression)))
    ) {
      invalid.push(
        file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
      );
    }
    ts.forEachChild(node, (child) => visit(child, inSvg));
  }
  visit(file);
  assert.deepEqual(
    invalid,
    [],
    "Raw SVG text crashes native rendering; use SVG shapes or SvgText.",
  );
});
