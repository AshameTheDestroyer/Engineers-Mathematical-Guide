import { FC, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button/Button";
import { ProfileImageKind } from "@/services/Backend";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/profile_images.json";

export type ProfileImageFieldProps = {
    kind: ProfileImageKind;
    current?: string;
    change: File | null | undefined;
    onChange: (change: File | null) => void;
};

export const ProfileImageField: FC<ProfileImageFieldProps> = ({
    kind,
    current,
    change,
    onChange,
}) => {
    const { language, GetLocale } = useLocalization();
    const input = useRef<HTMLInputElement>(null);
    const [preview, setPreview] = useState<string>();
    const [invalid, setInvalid] = useState(false);

    useEffect(() => {
        if (change == null) {
            setPreview(undefined);
            return;
        }
        const url = URL.createObjectURL(change);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [change]);

    const source = change === null ? undefined : (preview ?? current);
    const label = GetLocale(locales[kind], language);

    return (
        <div className="flex flex-col gap-2">
            <span className="font-bold">{label}</span>
            {source && (
                <img
                    className={
                        kind == "avatar"
                            ? "h-16 w-16 rounded-full object-cover"
                            : "h-16 w-full rounded-lg object-cover"
                    }
                    src={source}
                    alt={label}
                />
            )}
            <input
                ref={input}
                id={`input-${kind}`}
                className="sr-only"
                type="file"
                accept="image/png,image/jpeg"
                aria-label={label}
                tabIndex={-1}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file == null) {
                        return;
                    }
                    const isValid =
                        ["image/png", "image/jpeg"].includes(file.type) &&
                        /\.(jpe?g|png)$/i.test(file.name) &&
                        file.size <= 5 * 1024 * 1024;
                    setInvalid(!isValid);
                    if (isValid) {
                        onChange(file);
                    }
                }}
            />
            <div className="flex flex-wrap gap-2">
                <Button
                    thickness="thin"
                    aria-label={`${GetLocale(locales.choose, language)}: ${label}`}
                    onClick={() => input.current?.click()}
                >
                    {GetLocale(locales.choose, language)}
                </Button>
                {source && (
                    <Button
                        thickness="thin"
                        variant="error"
                        aria-label={`${GetLocale(locales.remove, language)}: ${label}`}
                        onClick={() => {
                            setInvalid(false);
                            onChange(null);
                        }}
                    >
                        {GetLocale(locales.remove, language)}
                    </Button>
                )}
            </div>
            {invalid && (
                <p role="alert" className="text-vibrant-red-normal">
                    {GetLocale(locales.invalid, language)}
                </p>
            )}
        </div>
    );
};
