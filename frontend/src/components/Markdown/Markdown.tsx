import { twJoin, twMerge } from "tailwind-merge";
import { FC, JSX, PropsWithChildren, ReactNode } from "react";
import { Separator } from "../Separator/Separator";
import { Typography } from "../Typography/Typography";
import { MarkdownDTO } from "@/schemas/MarkdownSchema";
import { MathExpression } from "../MathExpression/MathExpression";
import { useLocalization } from "../LocalizationProvider/LocalizationProvider";

export type MarkdownProps = MarkdownDTO;

function RenderLessonText(source: string): ReactNode {
    const parts = source.split(/(\*\*[^*]+\*\*|\$[^$\n]+\$)/g).filter(Boolean);
    return parts.map((part, i) => {
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
            return (
                <bdi key={i} dir="ltr">
                    <MathExpression
                        className="inline-block"
                        inline
                        variant="span"
                        dir="ltr"
                    >
                        {part.slice(1, -1)}
                    </MathExpression>
                </bdi>
            );
        }
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return (
                <span key={i} className="text-primary-normal font-bold">
                    {part.slice(2, -2)}
                </span>
            );
        }
        return <span key={i}>{part}</span>;
    });
}

export const Markdown: FC<MarkdownProps> = ({ props, element, children }) => {
    const { direction } = useLocalization();

    const Element = (() => {
        switch (element) {
            case "ul":
                return ({ className, ...props }) => (
                    <ul
                        className={twMerge(
                            "list-disc",
                            direction == "ltr" ? "pl-8" : "pr-8",
                            className as string
                        )}
                        {...props}
                    />
                );
            // @ts-expect-error
            case "li":
                if (typeof children != "string") {
                    return (props) => <li {...props} />;
                }
            case "a":
            case "p":
            case "q":
            case "h1":
            case "h2":
            case "h3":
            case "h4":
            case "h5":
            case "h6":
            case "th":
            case "td":
                return ({ className, children, ...props }) => (
                    <Typography
                        className={twMerge(
                            (
                                {
                                    h1: "text-2xl font-bold",
                                    h2: "text-xl font-bold",
                                    h3: "text-lg font-bold",
                                    h4: "text-md font-bold",
                                    h5: "text-xs font-bold",
                                    h6: "text-xs",
                                    a: "text-secondary-normal font-bold underline",
                                    q: twJoin(
                                        "bg-background-dark-hover border-3 border-transparent",
                                        direction == "ltr"
                                            ? "border-l-primary-normal! rounded-r-lg pl-2"
                                            : "border-r-primary-normal! rounded-l-lg pr-2"
                                    ),
                                } as Record<typeof element, string>
                            )[element],
                            className as string
                        )}
                        variant={element}
                        dir={direction}
                        {...props}
                    >
                        {typeof children == "string"
                            ? RenderLessonText(children)
                            : children}
                    </Typography>
                );
            case "mathjax":
                return ({ className, children, ...props }) => (
                    <MathExpression
                        variant="p"
                        dir="ltr"
                        className={twMerge("text-center", className as string)}
                        {...props}
                    >
                        {children as string}
                    </MathExpression>
                );
            case "table":
                return ({ className, ...props }) => (
                    <table
                        className={twMerge(
                            "[&_:is(td,th)]:border-background-darker [&>thead>tr]:bg-background-dark-active [&>tbody>tr:nth-of-type(2n)]:bg-background-dark-hover [&>tbody>tr:nth-of-type(2n+1)]:bg-background-normal [&_:is(td,th)]:border-2 [&_:is(td,th)]:p-2 [&_:is(td,th)]:text-start",
                            className as string
                        )}
                        {...props}
                    />
                );
            case "hr":
                return ({ className, ...props }) => (
                    <Separator
                        className={twMerge(
                            "border-background-dark-hover",
                            className as string
                        )}
                        thickness="thick"
                        orientation="horizontal"
                        {...props}
                    />
                );
            default:
                const Element_ = element as unknown as (
                    props: PropsWithChildren
                ) => JSX.Element;
                return (props) => <Element_ {...props} />;
        }
    })() as (props: PropsWithChildren<MarkdownDTO["props"]>) => JSX.Element;

    return (
        <Element {...(props as any)}>
            {children == null
                ? undefined
                : typeof children == "string"
                  ? children
                  : children.map((child, i) => <Markdown key={i} {...child} />)}
        </Element>
    );
};
