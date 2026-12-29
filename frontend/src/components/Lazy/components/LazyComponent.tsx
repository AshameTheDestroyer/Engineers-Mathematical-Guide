import { Lazy } from "../Lazy";
import { FC, PropsWithChildren } from "react";
import { Locale } from "@/components/Locale/Locale";
import { Button } from "@/components/Button/Button";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";

import locales from "@localization/lazy.json";

export type LazyComponentProps = PropsWithChildren<{
    skeleton?: PropsWithChildren["children"];
}>;

export const LazyComponent: FC<LazyComponentProps> = ({
    children,
    skeleton,
}) => {
    const { GetLocale, language } = useLocalization();

    return (
        <Lazy
            errorFallback={({ resetErrorBoundary }) => (
                <div className="flex flex-col gap-6">
                    <Locale className="font-bold" variant="h4">
                        {locales.error}
                    </Locale>
                    <p>{language == "ar" ? "تعذّر عرض هذه الصفحة." : "This page could not be shown."}</p>
                    <Button
                        className="max-w-max place-self-center [&>div]:px-4"
                        onClick={resetErrorBoundary}
                    >
                        <Locale>{locales.button}</Locale>
                    </Button>
                </div>
            )}
            loadingFallback={skeleton ?? GetLocale(locales.loading, language)}
        >
            {children}
        </Lazy>
    );
};
