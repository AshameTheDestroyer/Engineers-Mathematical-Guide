import { FC } from "react";

/** The notice a showcase course carries. Other courses have none. */
export const ShowcaseNotice: FC<{ text: string | undefined }> = ({ text }) =>
    text ? (
        <p
            role="note"
            data-showcase-notice
            className="shrink-0 break-words rounded-xl border-2 border-amber-500 bg-amber-100 px-4 py-3 font-bold text-amber-950"
        >
            {text}
        </p>
    ) : null;
