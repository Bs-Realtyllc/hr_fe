import { useEffect, useState } from "react";

/** Matches Tailwind's `md` breakpoint (768px): true on phones, where the month grid shows dots instead of chips. */
const BELOW_MD_QUERY = "(max-width: 767.98px)";

export function useIsBelowMd() {
    const [isBelowMd, setIsBelowMd] = useState(false);

    useEffect(() => {
        const mq = window.matchMedia(BELOW_MD_QUERY);
        const update = () => setIsBelowMd(mq.matches);
        update();
        mq.addEventListener("change", update);
        return () => mq.removeEventListener("change", update);
    }, []);

    return isBelowMd;
}
