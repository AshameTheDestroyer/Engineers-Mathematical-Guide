import { ReactNode, useState } from "react";
import { Button } from "@/components/Button/Button";

export function AdminRecordList<T extends { id?: string; username?: string }>({
    items,
    name,
    detail,
    actions,
    moreLabel,
    empty,
}: {
    items: Array<T>;
    name: (item: T) => string;
    detail?: (item: T) => ReactNode;
    actions: { Render: (item: T) => ReactNode };
    moreLabel: string;
    empty: string;
}) {
    const [open, setOpen] = useState<string>();
    if (items.length == 0) return <p>{empty}</p>;
    return (
        <ul className="flex flex-col gap-3">
            {items.map((item) => {
                const key = item.id ?? item.username ?? name(item);
                return (
                    <li key={key} className="border-background-darker flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4">
                        <div className="min-w-0">
                            <p className="text-lg font-bold" dir="auto">{name(item)}</p>
                            {detail && <div className="text-sm" dir="auto">{detail(item)}</div>}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                            <Button aria-label={moreLabel} onClick={() => setOpen(open == key ? undefined : key)}>{moreLabel}</Button>
                            {open == key && actions.Render(item)}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
