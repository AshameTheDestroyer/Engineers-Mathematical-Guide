import { useStudyText } from "@/hooks/useStudyText";
import { createPortal } from "react-dom";
import { Button } from "../Button/Button";
import { InputProps } from "../Input/Input";
import { twJoin, twMerge } from "tailwind-merge";
import { DropDownProps } from "../DropDown/DropDown";
import { Typography } from "../Typography/Typography";
import { DropDownList } from "../DropDownList/DropDownList";
import { useLocalization } from "../LocalizationProvider/LocalizationProvider";
import {
    FC,
    useRef,
    useState,
    useEffect,
    PropsWithChildren,
    InputHTMLAttributes,
    LabelHTMLAttributes,
    SelectHTMLAttributes,
    ButtonHTMLAttributes,
} from "react";

export type SelectProps<T extends EnumValues> = {
    options: T;
    name: string;
    value?: T[number];
    placeholderOfNone?: string;
    MapOptions?: (value: T[number]) => string;
    RendersOptions?: (key: T[number]) => PropsWithChildren["children"];
} & Omit<
    InputProps,
    "type" | "ref" | keyof InputHTMLAttributes<HTMLInputElement>
> &
    WithPartial<
        Omit<
            DropDownProps,
            "text" | "children" | keyof ButtonHTMLAttributes<HTMLButtonElement>
        >,
        "position"
    > &
    Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "children">;

export const Select = <T extends EnumValues>({
    id,
    ref,
    name,
    label,
    onFocus,
    required,
    onChange,
    className,
    MapOptions,
    errorMessage,
    value: _value,
    RendersOptions,
    options: _options,
    placeholderOfNone,
    variant = "default",
    doesTextGrow = true,
    functionallyRequired,
    doesHaveOverflowScroll,
    doesHaveMinimumWidth = true,
    doesCloseOnInteraction = true,
    position = "bottom-center",
    ...props
}: SelectProps<T>): ReturnType<FC<SelectProps<T>>> => {
    const inputID = `input-${id ?? name}`;
    const { direction } = useLocalization();
    const StudyText = useStudyText();

    const dropDownReference = useRef<HTMLDivElement>(null);
    const [labelParent, setLabelParent] = useState<HTMLButtonElement>();

    const selectReference = useRef<HTMLSelectElement>(null);
    const [value, setValue] = useState(_value ?? "");

    const options = value != "" && !required ? ["", ..._options] : _options;

    const variantClassNames: VariantClassNames = {
        default: {
            idle: "[&>button>div]:border-tertiary-light-active",
            hover: "hover:[&>button>div]:border-tertiary-normal",
            active: "active:[&>button>div]:border-tertiary-normal-active",
        },
        primary: {
            idle: "[&>button>div]:border-primary-normal",
            hover: "hover:[&>button>div]:border-primary-dark",
            active: "active:[&>button>div]:border-primary-dark-active",
        },
        secondary: {
            idle: "[&>button>div]:border-secondary-normal",
            hover: "hover:[&>button>div]:border-secondary-dark",
            active: "active:[&>button>div]:border-secondary-dark-active",
        },
        information: {
            idle: "[&>button>div]:border-vibrant-blue-normal",
            hover: "hover:[&>button>div]:border-vibrant-blue-dark",
            active: "active:[&>button>div]:saturate-150",
        },
        warning: {
            idle: "[&>button>div]:border-vibrant-yellow-normal",
            hover: "hover:[&>button>div]:border-vibrant-yellow-dark",
            active: "active:[&>button>div]:saturate-150",
        },
        success: {
            idle: "[&>button>div]:border-vibrant-green-normal",
            hover: "hover:[&>button>div]:border-vibrant-green-dark",
            active: "active:[&>button>div]:saturate-150",
        },
        error: {
            idle: "[&>button>div]:border-vibrant-red-normal",
            hover: "hover:[&>button>div]:border-vibrant-red-dark",
            active: "active:[&>button>div]:saturate-150",
        },
        epic: {
            idle: "[&>button>div]:border-vibrant-purple-normal",
            hover: "hover:[&>button>div]:border-vibrant-purple-dark",
            active: "active:[&>button>div]:saturate-150",
        },
    };

    useEffect(() => {
        if (dropDownReference.current == null) {
            return;
        }

        setLabelParent(
            dropDownReference.current.querySelector(
                "button"
            ) as HTMLButtonElement
        );
    }, [dropDownReference.current]);

    useEffect(() => {
        if (dropDownReference.current == null) {
            return;
        }

        const selected = value == "" ? "" : (MapOptions?.(value) ?? value);
        if (selectReference.current != null) {
            selectReference.current.value = String(selected);
        }
        onChange?.({ target: { value: selected } } as any);
    }, [value, dropDownReference.current]);

    const RenderOption: FC<{ option: typeof value }> = ({ option }) => {
        return option != ""
            ? (RendersOptions?.(option) ?? `${option}`.toTitleCase())
            : (placeholderOfNone ?? StudyText("none"));
    };

    return (
        <div
            ref={ref}
            id={id ?? name}
            className={twMerge("relative flex flex-col gap-3", className)}
        >
            <select
                ref={selectReference}
                id={inputID}
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none absolute opacity-0"
                name={name}
                required={functionallyRequired}
                onFocus={(e) => (
                    onFocus?.(e),
                    dropDownReference.current?.querySelector("button")?.click()
                )}
                {...props}
            >
                {value == "" && <option value="" />}
                {options.map((option, i) => (
                    <option key={i} value={MapOptions?.(option) ?? `${option}`}>
                        {MapOptions?.(option) ?? `${option}`}
                    </option>
                ))}
            </select>
            <DropDownList
                ref={dropDownReference}
                className={twMerge(
                    Object.values(variantClassNames[variant]),
                    value == ""
                        ? "[&>button:active>label]:top-6.5"
                        : "[&>button:active>label]:top-1",
                    direction == "ltr"
                        ? "[&>button>[data-content]]:pl-6 [&>button>[data-content]]:pr-3.5"
                        : "[&>button>[data-content]]:pl-3.5 [&>button>[data-content]]:pr-6",
                    "mb-1 h-[calc(var(--spacing)*10)] [&>button>[data-thickness]]:border-t-0 [&>button>div]:bg-[transparent!important] [&>button>div]:transition-[color,background-color,border,translate] [&>button>div]:duration-200 [&>button]:text-[var(--color-foreground-darker)!important]",
                    props.disabled &&
                        "[&>*]:saturate-100! [&>*]:contrast-100! [&>*]:grayscale-0! grayscale-50 opacity-50"
                )}
                position={position}
                disabled={props.disabled}
                doesTextGrow={doesTextGrow}
                text={<RenderOption option={value} />}
                doesHaveMinimumWidth={doesHaveMinimumWidth}
                doesCloseOnInteraction={doesCloseOnInteraction}
                doesHaveOverflowScroll={doesHaveOverflowScroll}
            >
                {options.map((option, i) => (
                    <Button
                        key={i}
                        data-selected={value == option}
                        variant={value == option ? "primary" : "default"}
                        onClick={(_e) => setValue(option)}
                    >
                        <RenderOption option={option} />
                    </Button>
                ))}
            </DropDownList>
            {labelParent != null &&
                createPortal(
                    <Typography<
                        HTMLLabelElement,
                        LabelHTMLAttributes<HTMLLabelElement>
                    >
                        className={twJoin(
                            direction == "ltr"
                                ? value == ""
                                    ? "top-5.5 right-10"
                                    : "top-0"
                                : value == ""
                                  ? "top-5.5 left-10"
                                  : "top-0",
                            direction == "ltr" ? "left-4" : "right-4",
                            "bg-background-light pointer-events-none absolute h-7 max-w-[calc(100%-var(--spacing)*10)] -translate-y-1/2 overflow-clip text-ellipsis text-nowrap px-2 text-start transition-[top,color,background-color] duration-200"
                        )}
                        variant="label"
                    >
                        {label ?? name.toTitleCase()}
                        {required && (
                            <span className="text-vibrant-red-normal font-bold">
                                *
                            </span>
                        )}
                    </Typography>,
                    labelParent
                )}
            {errorMessage != null && (
                <Typography
                    data-error-message
                    className={twJoin(
                        direction == "ltr" ? "pl-6" : "pr-6",
                        "text-vibrant-red-normal px-4"
                    )}
                    variant="p"
                >
                    {errorMessage}
                </Typography>
            )}
        </div>
    );
};
