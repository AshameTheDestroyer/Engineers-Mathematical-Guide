import { createContext, FC, Fragment, ReactNode, useContext, useEffect, useRef } from "react";
import { MathExpression } from "./MathExpression";
import { Typography, TypographyProps } from "../Typography/Typography";
import { useLocalization } from "../LocalizationProvider/LocalizationProvider";

const TOKEN = /(\$\$[^$]+\$\$|\$[^$\n]+\$|\*\*(?:[^*]|\*(?!\*))+\*\*)/g;
const TRAILING = /^[.,;:!?،؛؟)\]»]+/;

/** Text inside this context keeps each inline formula on one line when it fits there. */
export const UnbrokenFormulas = createContext(false);

const ContentWidth = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
};

/** The width `line` may use, which can exceed its own width when it shrinks to fit its text. */
function RoomFor(line: HTMLElement) {
    const before = line.style.width;
    const outer = getComputedStyle(line.parentElement!);
    if (outer.display.endsWith("grid") || (outer.display.endsWith("flex") && outer.flexDirection.startsWith("column"))) {
        line.style.width = "100%";
    }
    const room = ContentWidth(line);
    line.style.width = before;
    return room;
}

function LineOf(element: HTMLElement): HTMLElement | null {
    let line = element.parentElement;
    while (line != null && getComputedStyle(line).display.startsWith("inline")) {
        line = line.parentElement;
    }
    return line;
}

function Formula({ source }: { source: string }) {
    const unbroken = useContext(UnbrokenFormulas);
    const reference = useRef<HTMLElement>(null);

    useEffect(() => {
        const formula = reference.current;
        const line = unbroken && formula != null ? LineOf(formula) : null;
        if (formula == null || line == null) {
            return;
        }
        const group = formula.closest<HTMLElement>("[data-formula-group]") ?? formula;
        const Fit = () => {
            // Measure the room while formulas may wrap, so that they cannot widen it.
            const kept = [...line.querySelectorAll<HTMLElement>("[data-formula=unbroken]")];
            [formula, ...kept].forEach((item) => (item.dataset.formula = "wrapped"));
            const room = RoomFor(line);
            kept.forEach((item) => (item.dataset.formula = "unbroken"));
            formula.dataset.formula = "unbroken";
            if (group.getBoundingClientRect().width > room + 1) {
                formula.dataset.formula = "wrapped";
                // MathJax draws formulas on one line, so offer breaks after operators.
                for (const part of formula.querySelector("mjx-math")?.children ?? []) {
                    if (
                        part.localName == "mjx-mo" &&
                        (part.hasAttribute("space") ||
                            part.matches(":has(.mjx-c2C, .mjx-c3B)")) &&
                        part.nextElementSibling != null &&
                        part.nextElementSibling.localName != "wbr"
                    ) {
                        part.after(document.createElement("wbr"));
                    }
                }
            }
        };
        Fit();
        const resized = new ResizeObserver(Fit);
        resized.observe(line);
        // MathJax replaces the source text once it has typeset it.
        const typeset = new MutationObserver(Fit);
        typeset.observe(formula, { childList: true, subtree: true });
        document.fonts?.ready.then(Fit);
        return () => {
            resized.disconnect();
            typeset.disconnect();
        };
    }, [unbroken, source]);

    return (
        <bdi ref={reference} dir="ltr" className="[unicode-bidi:isolate]">
            <MathExpression className="inline-block" inline variant="span" dir="ltr">
                {source}
            </MathExpression>
        </bdi>
    );
}

/** Typesets $formulas$ and **bold** text inside a line of lesson writing. */
export function RenderFormulaText(source: string): ReactNode {
    const parts = source.split(TOKEN);
    const output: Array<ReactNode> = [];
    parts.forEach((part, i) => {
        if (part == "") {
            return;
        }
        if (i % 2 == 0) {
            output.push(<Fragment key={i}>{part}</Fragment>);
            return;
        }
        if (part.startsWith("**")) {
            output.push(
                <strong key={i} className="text-primary-normal font-bold">
                    {RenderFormulaText(part.slice(2, -2))}
                </strong>
            );
            return;
        }
        const size = part.startsWith("$$") ? 2 : 1;
        const formula = part.slice(size, -size).trim();
        const trailing = TRAILING.exec(parts[i + 1] ?? "")?.[0];
        if (trailing == null) {
            output.push(<Formula key={i} source={formula} />);
            return;
        }
        // Keep closing punctuation on the same line and side as its formula.
        parts[i + 1] = parts[i + 1].slice(trailing.length);
        output.push(
            <span key={i} data-formula-group className="whitespace-nowrap">
                <Formula source={formula} />
                {trailing}
            </span>
        );
    });
    return output;
}

export const FormulaText: FC<
    { children: string } & Omit<TypographyProps, "children">
> = ({ children, dir, ...props }) => {
    const { language } = useLocalization();
    return (
        <Typography dir={dir ?? (language == "ar" ? "rtl" : "ltr")} {...props}>
            {RenderFormulaText(children)}
        </Typography>
    );
};
