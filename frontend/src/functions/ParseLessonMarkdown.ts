import { MarkdownDTO } from "@/schemas/MarkdownSchema";

function heading(line: string): MarkdownDTO | undefined {
    const match = /^(#{1,6})\s+(.*)$/.exec(line);
    if (match == null) {
        return undefined;
    }
    return { element: `h${match[1].length}`, children: match[2] };
}

function listItem(line: string): string | undefined {
    const match = /^\s*[-*]\s+(.*)$/.exec(line);
    return match?.[1];
}

function opensDisplayMath(line: string) {
    const text = line.trim();
    if (!text.startsWith("$$")) {
        return false;
    }
    const close = text.indexOf("$$", 2);
    return close < 0 || close == text.length - 2;
}

/** Turns ordinary lesson writing into the same blocks the student reader uses. */
export function ParseLessonMarkdown(source: string): Array<MarkdownDTO> {
    const text = source.replace(/\r\n/g, "\n").trim();
    if (text == "") {
        return [];
    }
    try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
            return parsed as Array<MarkdownDTO>;
        }
    } catch {
        // Ordinary writing, not the old JSON block list.
    }

    const blocks: Array<MarkdownDTO> = [];
    const lines = text.split("\n");
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (line.trim() == "") {
            i += 1;
            continue;
        }
        if (line.trim() == "---") {
            blocks.push({ element: "hr" });
            i += 1;
            continue;
        }
        if (opensDisplayMath(line)) {
            const math: Array<string> = [];
            let current = line.trim();
            if (current != "$$") {
                current = current.replace(/^\$\$/, "");
            } else {
                current = "";
            }
            if (current.endsWith("$$") && current != "") {
                blocks.push({
                    element: "mathjax",
                    children: current.replace(/\$\$$/, "").trim(),
                });
                i += 1;
                continue;
            }
            if (current != "") {
                math.push(current);
            }
            i += 1;
            while (i < lines.length && !lines[i].includes("$$")) {
                math.push(lines[i]);
                i += 1;
            }
            if (i < lines.length) {
                math.push(lines[i].replace("$$", ""));
                i += 1;
            }
            blocks.push({ element: "mathjax", children: math.join("\n").trim() });
            continue;
        }
        const title = heading(line.trim());
        if (title != null) {
            blocks.push(title);
            i += 1;
            continue;
        }
        if (listItem(line) != null) {
            const items: Array<MarkdownDTO> = [];
            while (i < lines.length && listItem(lines[i]) != null) {
                items.push({ element: "li", children: listItem(lines[i]) });
                i += 1;
            }
            blocks.push({ element: "ul", children: items });
            continue;
        }
        const paragraph: Array<string> = [line.trim()];
        i += 1;
        while (
            i < lines.length &&
            lines[i].trim() != "" &&
            heading(lines[i].trim()) == null &&
            listItem(lines[i]) == null &&
            !opensDisplayMath(lines[i]) &&
            lines[i].trim() != "---"
        ) {
            paragraph.push(lines[i].trim());
            i += 1;
        }
        blocks.push({ element: "p", children: paragraph.join(" ") });
    }
    return blocks;
}
