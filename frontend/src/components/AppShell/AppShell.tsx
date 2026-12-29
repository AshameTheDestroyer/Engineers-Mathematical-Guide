import { EndSession, useMain } from "@/contexts";
import { FC, ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo/Logo";
import { Button } from "@/components/Button/Button";
import { Modal } from "@/components/Modal/Modal";
import { ThemeModeEnum } from "@/managers/LocalStorageManager";
import { useThemeMode } from "@/components/ThemeModeProvider/ThemeModeProvider";
import { useThemePalette } from "@/components/ThemePaletteProvider/ThemePaletteProvider";
import { useScreenSize } from "@/components/ScreenSizeProvider/ScreenSizeProvider";
import { useLocalization } from "@/components/LocalizationProvider/LocalizationProvider";
import { useExamination } from "@/components/ExaminationProvider/ExaminationProvider";
import { PIAssistantModal } from "@/components/PIAssistantModal/PIAssistantModal";
import {
    FetchLearningTracks,
    FetchMathEquations,
    FetchWebsitePageContent,
    WebsitePageSlug,
} from "@/services/Backend";
import { DISCOVER_ROUTES } from "@/routes/discover.routes";
import { REGISTRATION_ROUTES } from "@/routes/registration.routes";
import { APPLICATION_ROUTES } from "@/routes/application.routes";
import { GetKnownTitle, SubscribeToTitles } from "@/services/Backend";

import locales from "@localization/shell.json";

type Entry = { key: string; href: string; label: string; current: boolean };

const PAGE_SLUGS: WebsitePageSlug[] = ["about", "contact-us", "references", "help"];
const PAGE_NAMES: Record<WebsitePageSlug, string[]> = {
    about: ["About", "حَوْل", "حول", "من نحن"],
    "contact-us": ["Contact Us", "Contact", "تَواصَل مَعَنا", "تواصل معنا"],
    references: ["References", "المَراجِع", "المراجع"],
    help: ["Help", "مُساعَدة", "المساعدة"],
};

export function PageIsEmpty(text: string | undefined, slug: WebsitePageSlug) {
    const value = (text ?? "").trim();
    if (value == "") return true;
    return PAGE_NAMES[slug].some((name) => value.toLowerCase() == name.toLowerCase());
}

function useShellText() {
    const { language, GetLocale } = useLocalization();
    return (key: keyof typeof locales) => GetLocale(locales[key], language);
}

function NavList({ entries, onChoose }: { entries: Entry[]; onChoose?: () => void }) {
    return (
        <nav className="flex flex-col gap-1" aria-label="Main">
            {entries.map((entry) => (
                <Link
                    key={entry.key}
                    to={entry.href}
                    aria-current={entry.current ? "page" : undefined}
                    onClick={onChoose}
                    className={
                        "rounded-xl px-3 py-2 text-base font-bold transition " +
                        (entry.current
                            ? "bg-primary-normal text-white"
                            : "text-foreground-darker hover:bg-background-dark")
                    }
                >
                    {entry.label}
                </Link>
            ))}
        </nav>
    );
}

function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
    const T = useShellText();
    const { themeMode, SetThemeMode } = useThemeMode();
    const { themePalette, themePalettes, SetThemePalette } = useThemePalette();
    const modes = [
        [ThemeModeEnum.light, T("light")],
        [ThemeModeEnum.dark, T("dark")],
        [ThemeModeEnum.system, T("system")],
    ] as const;
    return (
        <Modal isOpen={open} setIsOpen={(next) => { if (next === false || (typeof next === "function" && !next(true))) onClose(); }} hasCloseButton className="bg-background-light flex max-w-md flex-col gap-4 p-6">
            <h2 className="text-xl font-bold">{T("settings")}</h2>
            <fieldset className="flex flex-col gap-2">
                <legend className="font-bold">{T("appearance")}</legend>
                <div className="flex flex-wrap gap-2">
                    {modes.map(([mode, label]) => (
                        <Button key={mode} variant={themeMode == mode ? "primary" : "default"} onClick={() => SetThemeMode(mode)}>
                            {label}
                        </Button>
                    ))}
                </div>
            </fieldset>
            <fieldset className="flex flex-col gap-2">
                <legend className="font-bold">{T("palette")}</legend>
                <div className="flex flex-wrap gap-2">
                    {themePalettes.map((palette) => (
                        <Button key={palette} variant={themePalette == palette ? "primary" : "default"} onClick={() => SetThemePalette(palette)}>
                            {palette}
                        </Button>
                    ))}
                </div>
            </fieldset>
            <Button className="self-end" onClick={onClose}>{T("close")}</Button>
        </Modal>
    );
}

function Trail() {
    const location = useLocation();
    const navigate = useNavigate();
    const T = useShellText();
    const { language } = useLocalization();
    const { isScreenSize } = useScreenSize();
    const [, setTitleTick] = useState(0);
    useEffect(() => SubscribeToTitles(() => setTitleTick((n) => n + 1)), []);
    const parts = location.pathname.split("/").filter(Boolean);
    const names: Record<string, string> = {
        courses: T("courses"),
        users: T("users"),
        "learning-tracks": T("tracks"),
        "math-equations": T("formulas"),
        pages: T("pages"),
        profile: T("profile"),
        modules: T("courses"),
    };
    const label = (part: string) => GetKnownTitle(part) ?? names[part] ?? (/^[0-9a-f]{24}$/i.test(part) || /^\d+$/.test(part) ? "" : part.replaceAll("-", " "));
    if (isScreenSize["max-lg"] || parts.length <= 1) {
        return (
            <button type="button" className="font-bold underline" onClick={() => navigate(-1)}>
                {T("back")}
            </button>
        );
    }
    const ancestors = parts.slice(0, -1).filter((part) => !["discover", "website", "dashboard"].includes(part)).slice(-2);
    return (
        <nav className="flex min-w-0 items-center gap-2 text-sm" aria-label="Breadcrumb">
            <button type="button" className="font-bold underline" onClick={() => navigate(-1)}>{T("back")}</button>
            {ancestors.map((part, i) => label(part) && (
                <span key={i} className="truncate" dir="auto">{label(part)}</span>
            ))}
            <span className="sr-only">{language}</span>
        </nav>
    );
}

export const SiteFooter: FC = () => {
    const T = useShellText();
    const { language } = useLocalization();
    const [links, setLinks] = useState<WebsitePageSlug[]>([]);
    useEffect(() => {
        let active = true;
        Promise.all(PAGE_SLUGS.map(async (slug) => {
            const content = await FetchWebsitePageContent(slug).catch(() => undefined);
            const text = language == "ar" ? content?.ar : content?.en;
            return PageIsEmpty(text, slug) ? undefined : slug;
        })).then((found) => active && setLinks(found.filter((slug): slug is WebsitePageSlug => slug != null)));
        return () => { active = false; };
    }, [language]);
    if (links.length == 0) return null;
    return (
        <footer className="border-background-darker mt-8 flex flex-wrap gap-4 border-t-2 pt-4 text-sm">
            {links.map((slug) => (
                <Link key={slug} className="underline" to={`/website/${slug}`}>{T(slug)}</Link>
            ))}
        </footer>
    );
};

export const AppShell: FC<{ children: ReactNode; registration?: boolean }> = ({ children, registration }) => {
    const { myUser } = useMain();
    const location = useLocation();
    const navigate = useNavigate();
    const T = useShellText();
    const { language, SetLanguage } = useLocalization();
    const { isScreenSize } = useScreenSize();
    const { examinationInformation } = useExamination();
    const inExam = examinationInformation != null && examinationInformation.result == null && !examinationInformation.finalized;
    const wide = !isScreenSize["max-lg"];
    const [drawer, setDrawer] = useState(false);
    const [settings, setSettings] = useState(false);
    const [logout, setLogout] = useState(false);
    const [assistant, setAssistant] = useState(false);
    const [tracks, setTracks] = useState(false);
    const [formulas, setFormulas] = useState(false);
    const adminArea = location.pathname.startsWith("/dashboard");

    useEffect(() => {
        let active = true;
        Promise.all([FetchLearningTracks().catch(() => []), FetchMathEquations().catch(() => [])]).then(([trackList, formulaList]) => {
            if (!active) return;
            const followed = myUser?.specialization;
            setTracks(trackList.some((track) => track["courses-count"] >= 2 || track.id == followed));
            setFormulas(formulaList.length > 0);
        });
        return () => { active = false; };
    }, [myUser?.specialization, language]);

    const learning: Entry[] = useMemo(() => {
        const here = (href: string) => location.pathname == href || location.pathname.startsWith(href + "/");
        const items: Entry[] = [
            { key: "home", href: "/website", label: T("home"), current: location.pathname == "/website" || location.pathname == "/" },
            { key: "courses", href: DISCOVER_ROUTES.base.routes.courses.absolute, label: T("courses"), current: here(DISCOVER_ROUTES.base.routes.courses.absolute) && !adminArea },
        ];
        if (tracks) items.push({ key: "tracks", href: DISCOVER_ROUTES.base.routes["learning-tracks"].absolute, label: T("tracks"), current: here(DISCOVER_ROUTES.base.routes["learning-tracks"].absolute) });
        if (formulas) items.push({ key: "formulas", href: DISCOVER_ROUTES.base.routes["math-equations"].absolute, label: T("formulas"), current: here(DISCOVER_ROUTES.base.routes["math-equations"].absolute) });
        if (myUser?.role == "admin") items.push({ key: "admin", href: "/dashboard/courses", label: T("admin"), current: adminArea });
        return items;
    }, [location.pathname, tracks, formulas, myUser?.role, language, adminArea]);

    const adminEntries: Entry[] = [
        { key: "courses", href: "/dashboard/courses", label: T("courses"), current: location.pathname.startsWith("/dashboard/courses") },
        { key: "users", href: "/dashboard/users", label: T("users"), current: location.pathname.startsWith("/dashboard/users") },
        { key: "tracks", href: "/dashboard/learning-tracks", label: T("tracks"), current: location.pathname.startsWith("/dashboard/learning-tracks") },
        { key: "formulas", href: "/dashboard/math-equations", label: T("formulas"), current: location.pathname.startsWith("/dashboard/math-equations") },
        { key: "pages", href: "/dashboard/pages", label: T("pages"), current: location.pathname.startsWith("/dashboard/pages") },
        { key: "back", href: "/website", label: T("back-to-learning"), current: false },
    ];

    const account = myUser == null ? (
        <div className="flex flex-col gap-1">
            <Link className="rounded-xl px-3 py-2 font-bold hover:bg-background-dark" to={`${REGISTRATION_ROUTES.base.routes.login.absolute}?return=${encodeURIComponent(location.pathname)}`}>{T("login")}</Link>
            <Link className="rounded-xl px-3 py-2 font-bold hover:bg-background-dark" to={`${REGISTRATION_ROUTES.base.routes.signup.absolute}?return=${encodeURIComponent(location.pathname)}`}>{T("signup")}</Link>
        </div>
    ) : (
        <div className="flex flex-col gap-1">
            <Link
                className={"rounded-xl px-3 py-2 font-bold " + (location.pathname.startsWith("/profile") ? "bg-primary-normal text-white" : "hover:bg-background-dark")}
                to={APPLICATION_ROUTES.base.routes.profile.absolute}
                aria-current={location.pathname.startsWith("/profile") ? "page" : undefined}
            >{T("profile")}</Link>
            <button type="button" className="rounded-xl px-3 py-2 text-start font-bold hover:bg-background-dark" onClick={() => setSettings(true)}>{T("settings")}</button>
            <button type="button" className="rounded-xl px-3 py-2 text-start font-bold hover:bg-background-dark" onClick={() => setLogout(true)}>{T("logout")}</button>
        </div>
    );

    const sidebar = (
        <div className="flex h-full flex-col gap-4 p-4">
            <Logo className="h-10" />
            <div className="flex grow flex-col gap-4 overflow-y-auto">
                <NavList entries={adminArea ? adminEntries : learning} onChoose={() => setDrawer(false)} />
            </div>
            {myUser == null && (
                <button type="button" className="rounded-xl px-3 py-2 text-start font-bold hover:bg-background-dark" onClick={() => { setDrawer(false); setSettings(true); }}>{T("settings")}</button>
            )}
            {account}
        </div>
    );

    const top = (
        <header className="border-background-darker bg-background-light sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b-2 px-4 py-2">
            {!wide && !inExam && !registration && (
                <Button aria-label={T("menu")} onClick={() => setDrawer(true)}>{T("menu")}</Button>
            )}
            {(registration || inExam) && <Logo className="h-8" />}
            {!registration && <Trail />}
            <div className="ms-auto flex items-center gap-2">
                <Button
                    aria-label={T("switch-language")}
                    onClick={() => SetLanguage(language == "ar" ? "en" : "ar")}
                >
                    {T("other-language")}
                </Button>
                {!registration && (
                    <Button onClick={() => setAssistant(true)}>{T("assistant")}</Button>
                )}
                {registration && (
                    <button type="button" className="font-bold underline" onClick={() => navigate(-1)}>{T("back")}</button>
                )}
            </div>
        </header>
    );

    return (
        <div className="bg-background-light flex min-h-screen">
            {wide && !inExam && !registration && (
                <aside className="border-background-darker bg-background-normal sticky top-0 h-screen w-60 shrink-0 border-e-2" data-sidebar>
                    {sidebar}
                </aside>
            )}
            <div className="flex min-w-0 grow flex-col">
                {top}
                <div className="flex grow flex-col px-4 py-4 sm:px-6">{children}</div>
                {!inExam && !registration && <div className="px-4 sm:px-6"><SiteFooter /></div>}
            </div>
            {drawer && (
                <div className="fixed inset-0 z-40 flex">
                    <button type="button" className="absolute inset-0 bg-black/40" aria-label={T("close-menu")} onClick={() => setDrawer(false)} />
                    <div className="bg-background-light relative z-10 h-full w-72 max-w-[85vw] shadow-lg" data-drawer>
                        {sidebar}
                    </div>
                </div>
            )}
            <SettingsPanel open={settings} onClose={() => setSettings(false)} />
            <PIAssistantModal isOpen={assistant} setIsOpen={setAssistant} />
            <Modal isOpen={logout} setIsOpen={setLogout} className="bg-background-light flex flex-col gap-4 p-6">
                <h2 className="text-xl font-bold">{T("logout-title")}</h2>
                <p>{T("logout-text")}</p>
                <div className="flex gap-2">
                    <Button onClick={() => setLogout(false)}>{T("cancel")}</Button>
                    <Button variant="primary" onClick={() => { EndSession(); setLogout(false); navigate("/website"); }}>{T("logout")}</Button>
                </div>
            </Modal>
        </div>
    );
};
