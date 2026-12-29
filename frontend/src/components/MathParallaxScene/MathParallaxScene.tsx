import { twMerge } from "tailwind-merge";
import { ChildlessComponentProps } from "@/types/ComponentProps";
import { useThemeMode } from "../ThemeModeProvider/ThemeModeProvider";
import { useGetMathEquations } from "@/services/MathEquations/useGetMathEquations";
import { InteractiveMathExpression } from "../InteractiveMathExpression/InteractiveMathExpression";
import {
    BlurredContainer,
    BlurredContainerProps,
} from "../BlurredContainer/BlurredContainer";
import { MathEquationDTO } from "@/schemas/MathEquationSchema";
import {
    FC,
    memo,
    useRef,
    useMemo,
    useEffect,
    CSSProperties,
    useImperativeHandle,
} from "react";

import "./math_parallax_scene.css";

export type MathParallaxSceneProps = ChildlessComponentProps<HTMLDivElement> & {
    sparseness?: number;
    duration?: `${number}${"s" | "ms"}`;
    direction?: { x?: "left" | "right"; y?: "top" | "bottom" };
} & Omit<BlurredContainerProps, "children">;

type EquationPlacement = {
    scale: number;
    top: string;
    left: string;
};

const EQUATION_COUNT = 10;
const LAYER_COUNT = 4;

function ChooseEquationIDs(equations: Array<MathEquationDTO>): Array<string> {
    const ids = equations.map((equation) => equation.id);
    ids.shuffle();
    return ids.slice(0, EQUATION_COUNT);
}

function PlaceEquations(
    count: number,
    sparseness: number
): Array<EquationPlacement> {
    return Array.from({ length: count }, () => ({
        scale: Math.random() * 0.25 + 1,
        top: `${Math.random() * 100 * sparseness}%`,
        left: `${Math.random() * 100 * sparseness}%`,
    }));
}

const EquationLayer: FC<{
    equations: Array<MathEquationDTO>;
    placements: Array<EquationPlacement>;
    animationName: string;
}> = memo(({ equations, placements, animationName }) => (
    <div
        className="math-parallax-layer absolute inset-0"
        style={{ animationName }}
    >
        {equations.map((mathEquation, i) => (
            <InteractiveMathExpression
                key={mathEquation.id}
                className="z-1 absolute"
                style={{
                    opacity: 1,
                    scale: placements[i]?.scale,
                    top: placements[i]?.top,
                    left: placements[i]?.left,
                }}
                information={mathEquation}
            >
                {mathEquation.equation}
            </InteractiveMathExpression>
        ))}
    </div>
));

export const MathParallaxScene: FC<MathParallaxSceneProps> = ({
    id,
    ref,
    className,
    blurPercentage,
    sparseness = 1.5,
    duration = "25s",
    blurType = "rectangular",
    direction = { x: "left", y: "top" },
}) => {
    const sectionRef = useRef<HTMLDivElement>(null);
    useImperativeHandle(ref, () => sectionRef.current!);

    const { isDarkThemed } = useThemeMode();

    const { data: allMathEquations } = useGetMathEquations(undefined, {
        usesSuspense: true,
    });

    // Query parsing builds a new array every render. Key off ids so the
    // chosen formulas and their places stay put unless the catalog changes.
    const catalogRef = useRef(allMathEquations);
    catalogRef.current = allMathEquations;
    const equationKey = allMathEquations
        .map((equation) => equation.id)
        .join(",");

    const chosenIDs = useMemo(() => {
        const catalog = equationKey
            .split(",")
            .map((equationID) =>
                catalogRef.current.find((equation) => equation.id == equationID)
            )
            .filter((equation) => equation != null);
        return ChooseEquationIDs(catalog);
    }, [equationKey]);

    const mathEquations = useMemo(() => {
        const byID = new Map(
            catalogRef.current.map((equation) => [equation.id, equation])
        );
        return chosenIDs
            .map((equationID) => byID.get(equationID))
            .filter((equation) => equation != null);
    }, [chosenIDs]);

    const placements = useMemo(
        () => PlaceEquations(chosenIDs.length, sparseness),
        [chosenIDs.length, sparseness]
    );

    const style = {
        "--duration": duration,
        "--y": direction.y == "top" ? 1 : direction.y == "bottom" ? -1 : 0,
        "--x": direction.x == "left" ? 1 : direction.x == "right" ? -1 : 0,
    } as CSSProperties;

    useEffect(() => {
        const scene = sectionRef.current;
        if (scene == null) {
            return;
        }

        const SyncPaused = () => {
            scene.classList.toggle("is-paused", document.hidden);
        };

        SyncPaused();
        document.addEventListener("visibilitychange", SyncPaused);

        return () => {
            document.removeEventListener("visibilitychange", SyncPaused);
        };
    }, []);

    return (
        <BlurredContainer
            id={id}
            style={style}
            ref={sectionRef}
            className={twMerge(
                "math-parallax-scene relative h-full w-full overflow-hidden",
                !isDarkThemed && "text-background-darker",
                className
            )}
            variant="section"
            blurType={blurType}
            blurPercentage={blurPercentage}
        >
            <div className="math-parallax-fade absolute inset-0" aria-hidden />
            {Array.from({ length: LAYER_COUNT }, (_, i) => (
                <EquationLayer
                    key={i}
                    equations={mathEquations}
                    placements={placements}
                    animationName={`math-equation-movement${i + 1}`}
                />
            ))}
        </BlurredContainer>
    );
};
