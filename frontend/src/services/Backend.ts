import axios from "axios";
import { HTTPManager } from "@/managers/HTTPManager";
import { LocalStorageManager } from "@/managers/LocalStorageManager";
import { EnvironmentVariables } from "@/managers/EnvironmentVariables";
import { CourseDTO, DetailedCourseDTO } from "@/schemas/CourseSchema";
import { ModuleDTO } from "@/schemas/ModuleSchema";
import { HasValidPracticeChoices, LessonDTO, LessonTypeEnum } from "@/schemas/LessonSchema";
import { Entry, EntryShape, ToEntryShape } from "@/schemas/EntrySchema";
import { QuestionDTO, QuestionTypeEnum } from "@/schemas/QuestionSchema";
import { EnrollmentDTO } from "@/schemas/EnrollmentSchema";
import { DetailedUserDTO, RoleEnum, UserDTO } from "@/schemas/UserSchema";
import { GenderEnum, Gender } from "@/schemas/SignupSchema";
import { DetailedLearningTrackDTO } from "@/schemas/LearningTrackSchema";
import {
    DetailedMathEquationDTO,
    MathEquationLevelEnum,
} from "@/schemas/MathEquationSchema";

import countries from "@json/countries.json";
import studyText from "@localization/study.json";
import { ParseLessonMarkdown } from "@/functions/ParseLessonMarkdown";

type LocalString = { en?: string; ar?: string } | string | undefined;

type BackendCourse = {
    id: string;
    title: LocalString;
    description: LocalString;
    detailedDescription?: LocalString;
    showcase?: boolean;
    showcaseNotice?: LocalString;
    image?: string;
    enrollmentCount?: number;
    ratingsCount?: number;
    averageRate?: number;
    prerequisites?: Array<string>;
    postrequisites?: Array<string>;
    chapters?: Array<string>;
    published?: boolean;
};

type BackendChapter = {
    id: string;
    title: LocalString;
    description: LocalString;
    quizDuration?: number;
    quizLength?: number | null;
    quizXP?: number;
    sortNumber?: number;
    quizQuestions?: Array<string>;
    lessons?: Array<string>;
    courseId: string;
    draft?: boolean;
};

type PracticeItem = NonNullable<LessonDTO["practice"]>[number];

type BackendLesson = {
    id: string;
    title: LocalString;
    content: LocalString;
    video?: string;
    sortNumber?: number;
    duration?: number;
    type: "video" | "reading";
    XP?: number;
    ready?: boolean;
    practice?: Array<Partial<EntryShape> & {
        id: string;
        generated?: boolean;
        question?: LocalString;
        options?: Array<string>;
        optionsAr?: Array<string>;
        multiple?: boolean;
    }>;
};

type BackendQuestion = Partial<EntryShape> & {
    id: string;
    question: LocalString;
    options: Array<string>;
    optionsAr?: Array<string>;
    multiple?: boolean;
    XP?: number;
    lesson?: { lessonNum: number; title: LocalString } | null;
};

export type UserSettings = {
    language?: string;
    themePalette?: string;
    themeMode?: string;
    directionMode?: string;
};

let mySettings: UserSettings | undefined;
export const GetMySettings = () => mySettings;

type BackendUser = {
    id: string;
    username: string;
    email?: string;
    phoneNumber?: string;
    name: LocalString;
    surname?: LocalString;
    bio?: LocalString;
    country: string;
    city?: string;
    profileImage?: string;
    coverImage?: string;
    XP?: number;
    streak?: number;
    type?: "male" | "female" | null;
    role?: "user" | "admin";
    specialization?: string | null;
    settings?: UserSettings;
};

type BackendLearningTrack = {
    id: string;
    title: LocalString;
    description: LocalString;
    detailedDescription: LocalString;
    image?: string;
    averageRate?: number;
    ratingsCount?: number;
    specializedCount?: number;
    tags?: Array<LocalString>;
    courses?: Array<string>;
};

type BackendEnrollment = {
    id: string;
    userId: string;
    courseId: string;
    completedChapters?: Array<string>;
    currentChapter?: string | null;
    lessonNum?: number;
    canDoExam?: boolean;
    progress?: number;
    grades?: Record<string, number>;
    lastStudied?: string;
    exam?: { startedAt?: string } | null;
    course: BackendCourse;
};

type BackendPassedCourse = {
    id: string;
    courseId: string;
    grade: number;
};

type BackendMathEquation = {
    id: string;
    title: LocalString;
    equation: string;
    description: LocalString;
    discoverer: LocalString;
    relatedCourses?: Array<string>;
    level: string;
};

type Page<T> = { data: Array<T>; total: number; totalPages: number };

const PAGE_SIZE = 500;

export const IsObjectID = (id: string | undefined): id is string =>
    id != null && /^[a-f0-9]{24}$/i.test(id);

/** Mirrors the deterministic ids written by backend/scripts/seed.js. */
function ResolveID(kind: string, id: string): string {
    if (IsObjectID(id)) {
        return id;
    }
    const input = `${kind}:${id}`;
    let hex = "";
    for (let seed = 1; seed <= 3; seed++) {
        let hash = (0x811c9dc5 ^ Math.imul(seed, 0x9e3779b1)) >>> 0;
        for (let i = 0; i < input.length; i++) {
            hash = Math.imul(hash ^ input.charCodeAt(i), 0x01000193) >>> 0;
        }
        hex += hash.toString(16).padStart(8, "0");
    }
    return hex;
}

export const ResolveCourseID = (id: string) => ResolveID("course", id);

const titles = new Map<string, string>();
const titleListeners = new Set<() => void>();

export const GetKnownTitle = (id: string) => titles.get(id);
export const SubscribeToTitles = (listener: () => void) => {
    titleListeners.add(listener);
    return () => {
        titleListeners.delete(listener);
    };
};

function Remember(id: string, title: string) {
    if (titles.get(id) != title) {
        titles.set(id, title);
        titleListeners.forEach((listener) => listener());
    }
    return title;
}

function Text(value: LocalString): string {
    if (value == null) {
        return "";
    }
    if (typeof value == "string") {
        return value;
    }
    const language = LocalStorageManager.Instance.items.language as "en" | "ar";
    return value[language] || value.en || value.ar || "";
}

function PublishedText(value: LocalString): string {
    if (value == null) {
        return "";
    }
    if (typeof value == "string") {
        return value;
    }
    const language = LocalStorageManager.Instance.items.language as "en" | "ar";
    return value[language] ?? "";
}

function ImageURL(
    resource: "courses" | "user" | "learning-tracks",
    filename?: string
) {
    return filename
        ? `${EnvironmentVariables.BACKEND_API_URL}/${resource}/images/${encodeURIComponent(filename)}`
        : undefined;
}

const inflight = new Map<string, Promise<unknown>>();

async function Get<T>(path: string, localize = true): Promise<T> {
    const language =
        LocalStorageManager.Instance.items.language == "ar" ? "ar" : "en";
    const key = `${LocalStorageManager.Instance.items.token ?? ""} ${localize ? language : "raw"} ${path}`;
    let request = inflight.get(key) as Promise<T> | undefined;
    if (request == null) {
        request = HTTPManager.get<T>(
            path,
            localize ? { headers: { "X-Language": language } } : undefined
        )
            .then((response) => response.data)
            .finally(() => inflight.delete(key));
        inflight.set(key, request);
    }
    return await request;
}

async function GetOptional<T>(path: string): Promise<T | undefined> {
    try {
        return await Get<T>(path);
    } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status == 404) {
            return undefined;
        }
        throw error;
    }
}

async function GetAll<T>(resource: string): Promise<Array<T>> {
    const first = await Get<Page<T>>(`/${resource}?page=1&limit=${PAGE_SIZE}`);
    const rest = await Promise.all(
        Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) =>
            Get<Page<T>>(`/${resource}?page=${i + 2}&limit=${PAGE_SIZE}`)
        )
    );
    return [first, ...rest].flatMap((page) => page.data);
}

async function GetMany<T extends { id: string }>(
    resource: string,
    ids: Array<string>,
    localize = true
): Promise<Array<T>> {
    const valid = ids.filter(IsObjectID);
    if (valid.length == 0) {
        return [];
    }
    const chunks: Array<Array<string>> = [];
    for (let i = 0; i < valid.length; i += 100) {
        chunks.push(valid.slice(i, i + 100));
    }
    const pages = await Promise.all(
        chunks.map((chunk) =>
            Get<Page<T>>(
                `/${resource}?ids=${chunk.join(",")}&page=1&limit=${chunk.length}`,
                localize
            )
        )
    );
    const byID = new Map(
        pages.flatMap((page) => page.data).map((item) => [item.id, item])
    );
    return valid
        .map((id) => byID.get(id))
        .filter((item): item is T => item != null);
}

async function GetOne<T>(resource: string, id: string | undefined) {
    return IsObjectID(id)
        ? await GetOptional<T>(`/${resource}/${id}`)
        : undefined;
}

/* Session */

export function GetSessionUserID(): string | undefined {
    const token = LocalStorageManager.Instance.items.token;
    if (token == null) {
        return undefined;
    }
    try {
        const payload = JSON.parse(
            atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
        );
        return payload.userId;
    } catch {
        return undefined;
    }
}

/* Courses */

async function GetTags(): Promise<Map<string, Array<string>>> {
    const links =
        await Get<Array<{ courseId: string; tag: { title: LocalString } }>>(
            "/courses-tags"
        );
    const tags = new Map<string, Array<string>>();
    for (const link of links) {
        tags.set(link.courseId, [
            ...(tags.get(link.courseId) ?? []),
            Text(link.tag.title),
        ]);
    }
    return tags;
}

function ToCourse(
    course: BackendCourse,
    tags: Map<string, Array<string>>
): CourseDTO {
    return {
        id: course.id,
        image: ImageURL("courses", course.image),
        title: Remember(course.id, Text(course.title)),
        description: Text(course.description),
        rating:
            Math.round(Math.min(5, Math.max(0, course.averageRate ?? 0)) * 10) /
            10,
        "rating-count": Math.max(0, Math.round(course.ratingsCount ?? 0)),
        "enrollment-count": Math.max(
            0,
            Math.round(course.enrollmentCount ?? 0)
        ),
        tags: tags.get(course.id) ?? [],
        locked: course.published == false || (course.chapters ?? []).length == 0,
    };
}

export async function FetchCourses(): Promise<Array<CourseDTO>> {
    const [courses, tags] = await Promise.all([
        GetAll<BackendCourse>("courses"),
        GetTags(),
    ]);
    return courses.map((course) => ToCourse(course, tags));
}

export async function FetchCoursesByIDs(
    ids: Array<string>
): Promise<Array<CourseDTO>> {
    if (ids.length == 0) {
        return [];
    }
    const resolved = ids.map(ResolveCourseID);
    const [courses, tags] = await Promise.all([
        GetMany<BackendCourse>("courses", resolved),
        GetTags(),
    ]);
    return courses.map((course) => ToCourse(course, tags));
}

export async function FetchCourse(
    id: string | undefined
): Promise<DetailedCourseDTO | undefined> {
    if (id == null) {
        return undefined;
    }
    const course = await GetOne<BackendCourse>("courses", ResolveCourseID(id));
    if (course == null) {
        return undefined;
    }
    const [tags, chapters, students] = await Promise.all([
        GetTags(),
        // Drafts are edited in the dashboard. Study screens show what students see, for admins too.
        GetMany<BackendChapter>("chapters", course.chapters ?? []).then((all) =>
            all.filter((chapter) => !chapter.draft)
        ),
        Get<Array<{ username: string; grade: number }>>(
            `/user-passed-courses/course/${course.id}`
        ),
    ]);
    chapters.forEach(ToModule);
    const exam = chapters.find((chapter) => HasExam(chapter));
    return {
        ...ToCourse(course, tags),
        modules: chapters.map((chapter) => chapter.id),
        "showcase-notice": course.showcase
            ? PublishedText(course.showcaseNotice)
            : undefined,
        "detailed-description":
            Text(course.detailedDescription) || Text(course.description),
        prerequisites: course.prerequisites ?? [],
        postrequisites: course.postrequisites ?? [],
        "exam-xp": exam?.quizXP ?? 0,
        "exam-duration": Math.min(90, Math.max(10, exam?.quizDuration ?? 10)),
        "top-10-students": students,
    };
}

/* Chapters */

const HasExam = (chapter: BackendChapter) =>
    (chapter.quizDuration ?? 0) > 0 && (chapter.quizQuestions ?? []).length > 0;

const LessonCount = (chapter: BackendChapter) =>
    (chapter.lessons ?? []).length + (HasExam(chapter) ? 1 : 0);

function ToModule(chapter: BackendChapter): ModuleDTO {
    return {
        id: chapter.id,
        title: Remember(chapter.id, Text(chapter.title)),
        description: Text(chapter.description),
        "lesson-count": LessonCount(chapter),
    };
}

export async function FetchModules(
    ids: Array<string>
): Promise<Array<ModuleDTO>> {
    return (await GetMany<BackendChapter>("chapters", ids)).map(ToModule);
}

export async function FetchModule(
    courseID: string | undefined,
    moduleID: string | undefined
): Promise<ModuleDTO | undefined> {
    const chapter = await GetOne<BackendChapter>("chapters", moduleID);
    return chapter != null && chapter.courseId == courseID
        ? ToModule(chapter)
        : undefined;
}

/* Lessons and exams */

function InLanguage(value: LocalString, language: "en" | "ar"): string {
    return typeof value == "string" ? value : (value?.[language] ?? "");
}

function ToQuestion(
    question: BackendQuestion,
    language: "en" | "ar" = LocalStorageManager.Instance.items.language == "ar"
        ? "ar"
        : "en"
): QuestionDTO {
    const options = (
        language == "ar" ? (question.optionsAr ?? []) : question.options
    ).slice(0, 4);
    const base = {
        title: InLanguage(question.question, language),
        options,
        points: Math.max(0, Math.round(question.XP ?? 0)),
    };
    const shape = ToEntryShape(question);
    if (shape != null) return { ...base, options: [], shape, type: QuestionTypeEnum.choose };
    const multiple = question.multiple == true;
    return multiple
        ? { ...base, type: QuestionTypeEnum.select, answers: [] }
        : { ...base, type: QuestionTypeEnum.choose };
}

export async function FetchLessons(
    courseID: string | undefined,
    moduleID: string | undefined
): Promise<Array<LessonDTO>> {
    const chapter = await GetOne<BackendChapter>("chapters", moduleID);
    if (chapter == null || chapter.courseId != courseID) {
        return [];
    }
    const [lessons, questions] = await Promise.all([
        GetMany<BackendLesson>("lessons", chapter.lessons ?? [], false),
        HasExam(chapter)
            ? GetMany<BackendQuestion>(
                  "questions",
                  chapter.quizQuestions ?? [],
                  false
              )
            : Promise.resolve([]),
    ]);
    const language =
        LocalStorageManager.Instance.items.language == "ar" ? "ar" : "en";

    const result: Array<LessonDTO> = lessons.map((lesson, i) => {
        const practice = (lesson.practice ?? []).flatMap((problem): Array<PracticeItem> => {
            const question = PublishedText(problem.question);
            const shape = ToEntryShape(problem);
            if (shape != null) {
                return question != ""
                    ? [{ id: problem.id, question, options: [], multiple: false, shape, generated: problem.generated == true }]
                    : [];
            }
            const options =
                (language == "ar" ? problem.optionsAr : problem.options) ?? [];
            return question != "" &&
                HasValidPracticeChoices(options.length) &&
                options.every((option) => option.trim() != "")
                ? [{
                      id: problem.id,
                      question,
                      options,
                      multiple: problem.multiple == true,
                  }]
                : [];
        });
        const base = {
            id: `${lesson.id}-${i + 1}`,
            title: PublishedText(lesson.title),
            "backend-id": lesson.id,
            ready:
                lesson.ready != false &&
                PublishedText(lesson.content) != "" &&
                PublishedText(lesson.title) != "",
            practice,
        };
        const duration = Math.max(0, Math.round(lesson.duration ?? 0));
        return {
            ...base,
            type: LessonTypeEnum.reading,
            "estimated-reading-time": duration,
        };
    });

    if (HasExam(chapter)) {
        result.push({
            id: `${chapter.id}-${result.length + 1}`,
            title: `${Text(studyText["examination"])}: ${PublishedText(chapter.title) || Text(chapter.title)}`,
            type: LessonTypeEnum.examination,
            questions: questions.map((question) => ToQuestion(question)),
            asked:
                chapter.quizLength != null && chapter.quizLength > 0
                    ? Math.min(chapter.quizLength, questions.length)
                    : questions.length,
            time: Math.round(chapter.quizDuration ?? 0),
        });
    }
    return result;
}

export async function FetchLesson(
    courseID: string | undefined,
    moduleID: string | undefined,
    lessonID: string | undefined
): Promise<LessonDTO | undefined> {
    if (courseID == null || moduleID == null || lessonID == null) {
        return undefined;
    }
    const lessons = await FetchLessons(courseID, moduleID);
    return lessons[Number(lessonID) - 1];
}

export async function FetchLessonContent(id: string | undefined) {
    const lessonID = id?.split("-")[0];
    const lesson = IsObjectID(lessonID)
        ? await Get<BackendLesson>(`/lessons/${lessonID}`, false)
        : undefined;
    const content = PublishedText(lesson?.content);
    if (content == "") {
        return [];
    }
    return ParseLessonMarkdown(content);
}

/** The values drawn for one generated problem, already written into its question. */
export type PracticeDraw = { problem: string; values: Array<number>; question: { en?: string; ar?: string } };

/** Solved practice of the signed-in student in a lesson, and the numbers drawn for it. */
export async function FetchPracticeStatus(lessonID: string) {
    return await Get<{ solved: Array<string>; draws?: Array<PracticeDraw> }>(
        `/lessons/${lessonID}/practice`,
        false
    );
}

export async function DrawPracticeNumbers(lessonID: string, problem: string) {
    return (await HTTPManager.post<PracticeDraw>(`/lessons/${lessonID}/practice/numbers`, { problem })).data;
}

export async function CheckLessonPractice(
    lessonID: string,
    problem: string,
    answer: Array<number> | Entry,
    drawn?: Array<number>,
    submission?: string
) {
    return (
        await HTTPManager.post<{
            solved: Array<string>;
            correct: boolean;
            correctOptions: Array<number>;
            expected?: Entry;
            explanation: LocalString;
        }>(`/lessons/${lessonID}/practice`, {
            problem,
            submission,
            ...(typeof answer == "string"
                ? { value: answer, drawn }
                : typeof answer[0] == "string"
                  ? { values: answer }
                  : { answer }),
        })
    ).data;
}

/* Math equations */

function ToMathEquation(
    equation: BackendMathEquation
): DetailedMathEquationDTO {
    const level = Object.values(MathEquationLevelEnum).includes(
        equation.level as MathEquationLevelEnum
    )
        ? (equation.level as MathEquationLevelEnum)
        : MathEquationLevelEnum.basic;
    return {
        id: equation.id,
        title: Remember(equation.id, Text(equation.title)),
        equation: equation.equation,
        description: Text(equation.description),
        discoverer: Text(equation.discoverer),
        "related-courses": equation.relatedCourses ?? [],
        level,
    };
}

export async function FetchMathEquations() {
    return (await GetAll<BackendMathEquation>("math-equations")).map(
        ToMathEquation
    );
}

export async function FetchMathEquation(id: string | undefined) {
    const equation = await GetOne<BackendMathEquation>("math-equations", id);
    return equation == null ? undefined : ToMathEquation(equation);
}

/* Users */

const countryAliases: Record<string, string> = {
    Syria: "sy",
    Libya: "ly",
};

function FlagOf(country: string) {
    if (country == null || country == "") {
        return "";
    }
    return (
        countryAliases[country] ??
        countries.find((item) => item.name == country || item.code == country.toUpperCase())?.code.toLowerCase() ??
        ""
    );
}

function ToUser(user: BackendUser): UserDTO {
    const avatar = ImageURL("user", user.profileImage);
    return {
        username: user.username,
        name: Text(user.name) || user.username,
        surname: Text(user.surname) || undefined,
        gender: user.type == "female" ? GenderEnum.female : user.type == "male" ? GenderEnum.male : undefined,
        country: user.country ?? "",
        "phone-number": user.phoneNumber ?? "",
        email: user.email ?? "",
        flag: FlagOf(user.country),
        avatar,
        "personal-image": avatar,
        "day-streak": Math.max(0, Math.round(user.streak ?? 0)),
    };
}

const GetFollowers = (id: string) =>
    Get<Array<{ id: string; followee: BackendUser }>>(
        `/followers/to-user/${id}`
    );

const GetFollowees = (id: string) =>
    Get<Array<{ id: string; follower: BackendUser }>>(`/followers/${id}`);

const GetEnrollments = (id: string) =>
    Get<Array<BackendEnrollment>>(`/user-enrolled-courses/user/${id}`);

const GetBookmarks = (id: string) =>
    Get<Array<{ id: string; course: BackendCourse }>>(
        `/user-bookmarked-courses/user/${id}`
    );

const GetPassedCourses = (id: string) =>
    Get<Array<BackendPassedCourse>>(`/user-passed-courses/user/${id}`);

type CourseLists = {
    enrolled: Array<string>;
    bookmarked: Array<string>;
    passed: Array<string>;
};

async function GetMyCourseLists(id: string): Promise<CourseLists> {
    const [enrolled, bookmarked, passed] = await Promise.all([
        GetEnrollments(id),
        GetBookmarks(id),
        GetPassedCourses(id),
    ]);
    return {
        enrolled: enrolled.map((item) => item.courseId),
        bookmarked: bookmarked.map((item) => item.course.id),
        passed: passed.map((item) => item.courseId),
    };
}

async function ToDetailedUser(
    user: BackendUser,
    isMine: boolean
): Promise<DetailedUserDTO> {
    const [followers, followees, courses] = await Promise.all([
        GetFollowers(user.id),
        GetFollowees(user.id),
        isMine
            ? GetMyCourseLists(user.id)
            : Get<CourseLists>(`/user/${user.id}/courses`),
    ]);
    return {
        ...ToUser(user),
        banner: ImageURL("user", user.coverImage),
        specialization: user.specialization || undefined,
        city: user.city ?? "",
        biography: Text(user.bio),
        role: user.role == "admin" ? RoleEnum.admin : RoleEnum.user,
        xp: Math.max(0, Math.round(user.XP ?? 0)),
        followers: followers.map((link) => link.followee.username),
        followees: followees.map((link) => link.follower.username),
        "enrolled-courses": courses.enrolled,
        "bookmarked-courses": courses.bookmarked,
        "finished-courses": courses.passed,
    };
}

export async function FetchMyUser(): Promise<DetailedUserDTO | undefined> {
    if (GetSessionUserID() == null) {
        return undefined;
    }
    try {
        const user = await Get<BackendUser>("/user/profile");
        mySettings = user.settings;
        return await ToDetailedUser(user, true);
    } catch (error) {
        const status = axios.isAxiosError(error)
            ? error.response?.status
            : undefined;
        if (status == 401 || status == 404) {
            LocalStorageManager.Instance.SetItem("token", undefined);
            return undefined;
        }
        throw error;
    }
}

export async function FetchUser(
    username: string | undefined
): Promise<DetailedUserDTO | undefined> {
    if (!username) {
        return undefined;
    }
    const user = await GetOptional<BackendUser>(
        `/user/${encodeURIComponent(username)}`
    );
    if (user == null) {
        return undefined;
    }
    return user.id == GetSessionUserID()
        ? await FetchMyUser()
        : await ToDetailedUser(user, false);
}

export async function FetchUsersByIDs(ids: Array<string>) {
    const users = await Promise.all(ids.map(FetchUser));
    return users.filter((user): user is DetailedUserDTO => user != null);
}

export async function FetchUsers(): Promise<Array<UserDTO>> {
    return (await Get<Array<BackendUser>>("/user")).map(ToUser);
}

export async function ToggleFollow(username: string) {
    const me = GetSessionUserID();
    if (me == null) {
        return;
    }
    const followees = await GetFollowees(me);
    const existing = followees.find(
        (link) => link.follower.username == username
    );
    if (existing != null) {
        await HTTPManager.delete(`/followers/${existing.id}`);
        return;
    }
    const user = await Get<BackendUser>(
        `/user/${encodeURIComponent(username)}`
    );
    await HTTPManager.post("/followers", { followee: user.id });
}

export type ProfileChanges = {
    username: string;
    name: string;
    surname?: string;
    gender?: Gender;
    country?: string;
    "phone-number"?: string;
    city?: string;
    biography?: string;
};

function LocalizedText(value: string) {
    if (value == "") {
        return { en: "", ar: "" };
    }
    const language = LocalStorageManager.Instance.items.language;
    return language == "ar" ? { ar: value } : { en: value };
}

export async function UpdateProfile(changes: ProfileChanges) {
    await HTTPManager.patch("/user/profile", {
        username: changes.username,
        name: LocalizedText(changes.name),
        surname: LocalizedText(changes.surname ?? ""),
        bio: LocalizedText(changes.biography ?? ""),
        phoneNumber: changes["phone-number"] ?? "",
        country: changes.country || undefined,
        city: changes.city ?? "",
        type: changes.gender,
    });
}

let settingsQueue: Promise<unknown> = Promise.resolve();

export function SaveSettings(settings: UserSettings) {
    mySettings = settings;
    settingsQueue = settingsQueue
        .then(() => HTTPManager.patch("/user/profile", { settings }))
        .catch(() => undefined);
}

/* Learning tracks */

function ToLearningTrack(
    track: BackendLearningTrack
): DetailedLearningTrackDTO {
    const courses = track.courses ?? [];
    return {
        id: track.id,
        image: ImageURL("learning-tracks", track.image),
        title: Remember(track.id, Text(track.title)),
        description: Text(track.description),
        "detailed-description":
            Text(track.detailedDescription) || Text(track.description),
        rating: Math.min(5, Math.max(0, track.averageRate ?? 0)),
        "rating-count": Math.max(0, Math.round(track.ratingsCount ?? 0)),
        "courses-count": courses.length,
        "specialized-count": Math.max(
            0,
            Math.round(track.specializedCount ?? 0)
        ),
        tags: (track.tags ?? []).map(Text),
        courses,
    };
}

export async function FetchLearningTracks() {
    return (await GetAll<BackendLearningTrack>("learning-tracks")).map(
        ToLearningTrack
    );
}

export async function FetchLearningTrack(id: string | undefined) {
    if (id == null) {
        return undefined;
    }
    const track = await GetOne<BackendLearningTrack>(
        "learning-tracks",
        ResolveID("learning-track", id)
    );
    return track == null ? undefined : ToLearningTrack(track);
}

export async function FetchSpecializedUsers(id: string | undefined) {
    if (!IsObjectID(id)) {
        return [];
    }
    const users = await Get<Array<BackendUser>>(`/learning-tracks/${id}/users`);
    return await Promise.all(users.map((user) => ToDetailedUser(user, false)));
}

export async function SetSpecialization(id: string, isSpecialized: boolean) {
    const path = `/learning-tracks/${id}/specialization`;
    if (isSpecialized) {
        await HTTPManager.post(path);
    } else {
        await HTTPManager.delete(path);
    }
}

/* Enrollments, bookmarks and progress */

export async function ToggleBookmark(courseID: string) {
    const me = GetSessionUserID();
    if (me == null) {
        return;
    }
    const existing = (await GetBookmarks(me)).find(
        (item) => item.course.id == courseID
    );
    if (existing != null) {
        await HTTPManager.delete(`/user-bookmarked-courses/${existing.id}`);
    } else {
        await HTTPManager.post("/user-bookmarked-courses", {
            courseId: courseID,
        });
    }
}

export async function ToggleEnrollment(courseID: string) {
    const me = GetSessionUserID();
    if (me == null) {
        return;
    }
    const existing = (await GetEnrollments(me)).find(
        (item) => item.courseId == courseID
    );
    if (existing != null) {
        await HTTPManager.delete(`/user-enrolled-courses/${existing.id}`);
    } else {
        await HTTPManager.post("/user-enrolled-courses", {
            courseId: courseID,
        });
    }
}

export async function EnrollInCourse(courseID: string) {
    const me = GetSessionUserID();
    if (me == null) {
        return;
    }
    if ((await GetEnrollments(me)).some((item) => item.courseId == courseID)) {
        return;
    }
    await HTTPManager.post("/user-enrolled-courses", { courseId: courseID });
}

async function FindEnrollment(courseID: string | undefined) {
    const me = GetSessionUserID();
    if (me == null || courseID == null) {
        return undefined;
    }
    const enrollment = (await GetEnrollments(me)).find(
        (item) => item.courseId == courseID
    );
    if (enrollment == null) {
        return undefined;
    }
    const chapters = await GetMany<BackendChapter>(
        "chapters",
        enrollment.course.chapters ?? []
    );
    return { enrollment, chapters };
}

/** When the student last enrolled, advanced or began the running exam in a course. */
function LastActivity({ id, lastStudied, exam }: BackendEnrollment) {
    // Older records may lack a date. The start of an id holds its creation time in seconds.
    const created = parseInt(id.slice(0, 8), 16) * 1000;
    return Math.max(
        ...[created, Date.parse(lastStudied ?? ""), Date.parse(exam?.startedAt ?? "")].filter(
            Number.isFinite
        ),
        0
    );
}

/**
 * The courses the signed-in student is enrolled in, the one to continue first:
 * unfinished before finished, and within each the most recently studied.
 */
export async function FetchEnrolledCourseIDs(): Promise<Array<string>> {
    const me = GetSessionUserID();
    if (me == null) {
        return [];
    }
    return (await GetEnrollments(me))
        .sort(
            (a, b) =>
                Number(a.currentChapter == null) - Number(b.currentChapter == null) ||
                LastActivity(b) - LastActivity(a)
        )
        .map((enrollment) => enrollment.courseId);
}

export async function FetchEnrollment(
    courseID: string | undefined,
    username: string | undefined
): Promise<EnrollmentDTO | undefined> {
    if (username == null) {
        return undefined;
    }
    const found = await FindEnrollment(courseID);
    if (found == null) {
        const me = GetSessionUserID();
        if (me == null || courseID == null) {
            return undefined;
        }
        const passed = await Get<Array<BackendPassedCourse>>(
            `/user-passed-courses/user/${me}`
        );
        if (!passed.some((item) => item.courseId == courseID)) {
            return undefined;
        }
        const course = await GetOne<BackendCourse>("courses", courseID);
        const chapters = await GetMany<BackendChapter>(
            "chapters",
            course?.chapters ?? []
        );
        return {
            course: courseID,
            username,
            progress: chapters.map((chapter) => ({
                module: chapter.id,
                "finished-lessons": LessonCount(chapter),
                grade: passed.find((item) => item.courseId == courseID)?.grade,
            })),
        };
    }
    const { enrollment, chapters } = found;
    const lessonNum = enrollment.lessonNum ?? 1;
    const completed = enrollment.completedChapters ?? [];
    const current = enrollment.currentChapter ?? undefined;

    return {
        course: enrollment.courseId,
        username,
        current,
        // Only open modules appear here.
        progress: chapters
            .filter((chapter) => chapter.id == current || completed.includes(chapter.id))
            .map((chapter) => {
                const count = LessonCount(chapter);
                return {
                    module: chapter.id,
                    "finished-lessons":
                        chapter.id != current
                            ? count
                            : // Only passing the exam finishes the last step of the current module.
                              Math.max(0, Math.min(count - 1, lessonNum - 1)),
                    grade: enrollment.grades?.[chapter.id],
                };
            }),
    };
}

export async function CompleteLesson(
    courseID: string,
    moduleID: string,
    lessonID: string
) {
    const me = GetSessionUserID();
    if (me == null) {
        return;
    }
    const enrollment = (await GetEnrollments(me)).find(
        (item) => item.courseId == courseID
    );
    if (enrollment == null) {
        return;
    }
    await HTTPManager.post(`/user-enrolled-courses/${enrollment.id}/lessons`, {
        chapterId: moduleID,
        lessonNum: Number(lessonID),
    });
}

/* Exams */

type ExamAnswer = number | Array<number> | Entry | null;

/** The outcome of each typed answer, stored when the exam was graded. */
type KeyResult = { kind: EntryShape["kind"]; expected: Entry; correct: boolean };

export type ExamResult = {
    keys?: Array<KeyResult | null>;
    grade: number;
    XP: number;
    passed: boolean;
    solutions: Array<Array<number>>;
    explanations?: Array<LocalString>;
};

/** The questions one attempt was given, in the order it shows them. */
export type ExamQuestion = QuestionDTO & {
    /** The lesson that teaches this question, given in reviews. */
    lesson?: { number: string; title: string };
};

type ExamCopy = Array<{ en: ExamQuestion; ar: ExamQuestion }>;

function ToExamQuestion(
    question: BackendQuestion,
    language: "en" | "ar"
): ExamQuestion {
    const { lesson } = question;
    return {
        ...ToQuestion(question, language),
        lesson: lesson
            ? {
                  number: String(lesson.lessonNum),
                  title: InLanguage(lesson.title, language),
              }
            : undefined,
    };
}

export type Examination = {
    questions?: ExamCopy;
    courseID: string;
    moduleID: string;
    lessonID: string;
    finalized: boolean;
    "check-my-answers": boolean;
    "started-at"?: string;
    "finished-at"?: string | null;
    "finishes-at": string;
    "last-tab": number;
    "chosen-answers": Array<ExamAnswer | undefined>;
    result?: ExamResult | null;
};

type BackendExam = {
    courseId: string;
    chapterId: string;
    lessonNum: number;
    startedAt?: string;
    finishesAt: string;
    finalizedAt?: string | null;
    answers: Array<ExamAnswer>;
    questions?: Array<BackendQuestion>;
    tab: number;
    result?: ExamResult | null;
};

const EXAM_PATH = "/user-enrolled-courses/exam";

function ToExamination(exam: BackendExam): Examination {
    return {
        // Both languages, because an attempt outlives a change of language.
        questions: exam.questions?.map((question) => ({
            en: ToExamQuestion(question, "en"),
            ar: ToExamQuestion(question, "ar"),
        })),
        courseID: exam.courseId,
        moduleID: exam.chapterId,
        lessonID: String(exam.lessonNum),
        finalized: exam.finalizedAt != null,
        "check-my-answers": false,
        "started-at": exam.startedAt,
        "finished-at": exam.finalizedAt,
        "finishes-at": exam.finishesAt,
        "last-tab": exam.tab,
        "chosen-answers": exam.answers.map((answer) => answer ?? undefined),
        result: exam.result,
    };
}

export async function FetchExamination() {
    const { data } = await HTTPManager.get<{ exam: BackendExam | null }>(
        EXAM_PATH
    );
    return data.exam == null ? undefined : ToExamination(data.exam);
}

export async function FetchExamReview(moduleID: string) {
    const { data } = await HTTPManager.get<{ exam: BackendExam | null }>(
        `${EXAM_PATH}/review/${moduleID}`
    );
    return data.exam == null ? undefined : ToExamination(data.exam);
}

export type ExamAccess = {
    limit: number | null;
    left: number | null;
    waitMinutes: number | null;
    blocked: "limit" | "wait" | null;
    retryAt: string | null;
    now: string;
};

export async function FetchExamAccess(moduleID: string) {
    return (await HTTPManager.get<ExamAccess>(`${EXAM_PATH}/access/${moduleID}`)).data;
}

export async function BeginExamination(courseID: string, moduleID: string) {
    const { data } = await HTTPManager.post<BackendExam>(EXAM_PATH, {
        courseId: courseID,
        chapterId: moduleID,
    });
    return ToExamination(data);
}

export async function SaveExamination(changes: {
    answers?: Array<ExamAnswer | undefined>;
    tab?: number;
    finalized?: boolean;
}) {
    const { data } = await HTTPManager.patch<BackendExam>(EXAM_PATH, {
        ...changes,
        answers: changes.answers?.map((answer) => answer ?? null),
    });
    return data.answers;
}

export async function GradeExamination() {
    const { data } = await HTTPManager.post<BackendExam>(`${EXAM_PATH}/submit`);
    return ToExamination(data);
}

export async function EndExamination() {
    await HTTPManager.delete(EXAM_PATH);
}

/* Website pages */

export type WebsitePageSlug = "about" | "contact-us" | "help" | "references";

export async function FetchWebsitePage(slug: WebsitePageSlug) {
    const page = await Get<{ content: LocalString }>(`/pages/${slug}`);
    return Text(page.content);
}

export async function FetchWebsitePageContent(slug: WebsitePageSlug) {
    const page = await Get<{ content: LocalString }>(`/pages/${slug}`);
    const content = page.content;
    if (content == null || typeof content == "string") {
        return { en: typeof content == "string" ? content : "", ar: typeof content == "string" ? content : "" };
    }
    return { en: content.en ?? "", ar: content.ar ?? "" };
}

/* Course ratings */

export type CourseRating = {
    id: string;
    rating: number;
    feedback: string;
    username: string;
    name: string;
    isMine: boolean;
};

export async function FetchCourseRatings(
    courseID: string
): Promise<Array<CourseRating>> {
    const ratings = await Get<
        Array<{
            id: string;
            userId: string;
            rating: number;
            feedback?: LocalString;
            user: BackendUser;
        }>
    >(`/course-rating/to-course/${courseID}`);
    const me = GetSessionUserID();
    return ratings.map((rating) => ({
        id: rating.id,
        rating: rating.rating,
        feedback: Text(rating.feedback),
        username: rating.user.username,
        name: Text(rating.user.name) || rating.user.username,
        isMine: rating.userId == me,
    }));
}

export async function SaveCourseRating(
    courseID: string,
    id: string | undefined,
    rating: number,
    feedback: string
) {
    const language = LocalStorageManager.Instance.items.language;
    const text =
        language == "ar" ? { en: "", ar: feedback } : { en: feedback, ar: "" };
    if (id == null) {
        await HTTPManager.post("/course-rating", {
            courseId: courseID,
            rating,
            feedback: text,
        });
    } else {
        await HTTPManager.patch(`/course-rating/${id}`, {
            rating,
            feedback: text,
        });
    }
}

export async function RemoveCourseRating(id: string) {
    await HTTPManager.delete(`/course-rating/${id}`);
}

export async function ChangePassword(
    currentPassword: string,
    newPassword: string
) {
    await HTTPManager.post("/auth/change-password", {
        currentPassword,
        newPassword,
    });
}

export type RecentActivity = {
    id: string;
    username: string;
    name: string;
    chapter?: string;
    course?: string;
    xp: number;
    date: string;
};

export async function FetchRecentActivity(): Promise<Array<RecentActivity>> {
    const activities = await Get<
        Array<{
            id: string;
            username: string;
            name?: LocalString;
            surname?: LocalString;
            chapter?: LocalString;
            course?: LocalString;
            XP?: number;
            date: string;
        }>
    >("/last-month-activities/recent");
    return activities.map((activity) => ({
        id: activity.id,
        username: activity.username,
        name:
            [Text(activity.name), Text(activity.surname)]
                .filter(Boolean)
                .join(" ") || activity.username,
        chapter: Text(activity.chapter) || undefined,
        course: Text(activity.course) || undefined,
        xp: activity.XP ?? 0,
        date: activity.date,
    }));
}

export type ProfileImageKind = "avatar" | "banner";

export async function SetProfileImage(
    kind: ProfileImageKind,
    file: File | null
) {
    const path = `/user/profile/images/${kind}`;
    if (file == null) {
        await HTTPManager.delete(path);
        return;
    }
    const body = new FormData();
    body.append("image", file);
    await HTTPManager.post(path, body, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
    });
}
