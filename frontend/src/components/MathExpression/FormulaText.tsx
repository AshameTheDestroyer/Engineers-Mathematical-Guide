import { FC, Fragment, ReactNode } from "react";
import { MathExpression } from "./MathExpression";
import { Typography, TypographyProps } from "../Typography/Typography";
import { useLocalization } from "../LocalizationProvider/LocalizationProvider";

const TOKEN = /(\$\$[^$]+\$\$|\$[^$\n]+\$|\*\*(?:[^*]|\*(?!\*))+\*\*)/g;
const TRAILING = /^[.,;:!?،؛؟)\]»]+/;

function Formula({ source }: { source: string }) {
    return (
        <bdi dir="ltr" className="[unicode-bidi:isolate]">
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
            <span key={i} className="whitespace-nowrap">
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
