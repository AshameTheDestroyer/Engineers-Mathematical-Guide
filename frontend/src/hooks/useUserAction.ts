import { useState } from "react";
import { RefreshUserData } from "@/contexts";

export function useUserAction() {
    const [isPending, setIsPending] = useState(false);

    async function Run(action: () => Promise<void>) {
        if (isPending) {
            return;
        }
        setIsPending(true);
        try {
            await action();
            await RefreshUserData();
        } catch (error) {
            console.error(error);
        } finally {
            setIsPending(false);
        }
    }

    return { isPending, Run };
}
