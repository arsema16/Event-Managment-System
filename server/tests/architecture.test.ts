import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// Components may only import each other through components/<name> (the index), never through a deep file.
const componentsDir = path.join(__dirname, "../src/components");
const components = fs.readdirSync(componentsDir).filter((d) => fs.statSync(path.join(componentsDir, d)).isDirectory());

const sourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir).flatMap((f) => {
    const full = path.join(dir, f);
    return fs.statSync(full).isDirectory() ? sourceFiles(full) : full.endsWith(".ts") ? [full] : [];
  });

describe("component boundaries", () => {
  it("every component has an index.ts that states what it provides and requires", () => {
    for (const name of components) {
      const index = fs.readFileSync(path.join(componentsDir, name, "index.ts"), "utf8");
      expect(index, name).toMatch(/Responsibility:/);
      expect(index, name).toMatch(/Provides:/);
      expect(index, name).toMatch(/Requires:/);
    }
  });

  it("no component imports another component's internal files", () => {
    const offenders: string[] = [];
    for (const name of components) {
      for (const file of sourceFiles(path.join(componentsDir, name))) {
        const imports = fs.readFileSync(file, "utf8").matchAll(/from "\.\.\/([a-z]+)\/[^"]+"/g);
        for (const m of imports) if (components.includes(m[1]) && m[1] !== name) offenders.push(`${path.relative(componentsDir, file)} -> ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
