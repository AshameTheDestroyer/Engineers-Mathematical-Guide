import { FC } from "react";
import { MathJax } from "better-react-mathjax";
import { Typography, TypographyProps } from "../Typography/Typography";

export type MathExpressionProps = {
    children: string;
    inline?: boolean;
} & Either<{ variant?: undefined }, Omit<TypographyProps, "children">>;

export const MathExpression: FC<MathExpressionProps> = ({
    id,
    ref,
    inline,
    variant,
    children,
    className,
    ...props
}) => {
    const content = (
        // MathJax does not notice changed text in production builds.
        <MathJax key={children}>{`\\(${inline ? "" : "\\displaystyle"} ${children}\\)`}</MathJax>
    );

    if (variant == null) {
        return content;
    }

    return (
        <Typography
            id={id}
            ref={ref}
            className={className}
            variant={variant}
            dir="ltr"
            {...props}
        >
            {content}
        </Typography>
    );
};
