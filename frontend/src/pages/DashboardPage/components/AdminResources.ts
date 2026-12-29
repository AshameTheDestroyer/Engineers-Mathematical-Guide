import { HTTPManager } from "@/managers/HTTPManager";
import { AdminGet, AdminRecord, AdminSave } from "@/services/Admin";
import { AdminField, AdminResource } from "./AdminEditor";

const title: AdminField = {
    name: "title",
    label: "title",
    kind: "localized",
    required: true,
};
const description: AdminField = {
    name: "description",
    label: "description",
    kind: "localized",
    required: true,
    multiline: true,
};
const detailedDescription: AdminField = {
    name: "detailedDescription",
    label: "detailed-description",
    kind: "localized",
    multiline: true,
};
const image: AdminField = { name: "image", label: "image", kind: "image" };
const tags: AdminField = { name: "tags", label: "tags", kind: "tags" };

export const CourseResource: AdminResource = {
    resource: "courses",
    fields: [
        title,
        description,
        detailedDescription,
        {
            name: "showcaseNotice",
            label: "showcase-notice",
            kind: "localized",
            multiline: true,
            shownBy: "showcase",
        },
        image,
        tags,
        { name: "prerequisites", label: "prerequisites", kind: "courses" },
        { name: "postrequisites", label: "postrequisites", kind: "courses" },
        {
            name: "published",
            label: "published",
            kind: "select",
            options: ["false", "true"],
        },
    ],
    load: async (id) => {
        const [course, links] = await Promise.all([
            AdminGet(`/courses/${id}`),
            AdminGet<Array<AdminRecord>>(`/courses-tags/to-course/${id}`),
        ]);
        return {
            ...course,
            published: course.published ? "true" : "false",
            tags: links
                .filter((link) => link.tag)
                .map((link) => link.tag.title),
        };
    },
    save: async (id, { tags, ...data }) => {
        const course = await AdminSave("courses", id, {
            ...data,
            published: data.published == "true" || data.published == true,
        });
        await HTTPManager.patch(`/courses-tags/to-course/${course.id}`, {
            tags,
        });
    },
};

export const LearningTrackResource: AdminResource = {
    resource: "learning-tracks",
    fields: [
        title,
        description,
        detailedDescription,
        image,
        tags,
        { name: "courses", label: "courses", kind: "courses" },
    ],
};

export const MathEquationResource: AdminResource = {
    resource: "math-equations",
    fields: [
        title,
        {
            name: "equation",
            label: "equation",
            kind: "text",
            required: true,
            multiline: true,
        },
        description,
        {
            name: "discoverer",
            label: "discoverer",
            kind: "localized",
            required: true,
        },
        {
            name: "level",
            label: "level",
            kind: "select",
            options: ["basic", "intermediate", "advanced"],
        },
        { name: "relatedCourses", label: "related-courses", kind: "courses" },
    ],
};

export const UserResource: AdminResource = {
    resource: "user",
    fields: [
        { name: "username", label: "username", kind: "text", required: true },
        {
            name: "email",
            label: "email",
            kind: "text",
            type: "email",
            required: true,
        },
        {
            name: "password",
            label: "password",
            kind: "text",
            type: "password",
            required: true,
            only: "create",
        },
        {
            name: "password",
            label: "new-password",
            kind: "text",
            type: "password",
            only: "edit",
        },
        { name: "name", label: "name", kind: "localized", required: true },
        { name: "surname", label: "surname", kind: "localized" },
        { name: "bio", label: "bio", kind: "localized", multiline: true },
        { name: "phoneNumber", label: "phone", kind: "text" },
        { name: "country", label: "country", kind: "text", required: true },
        { name: "city", label: "city", kind: "text" },
        {
            name: "type",
            label: "gender",
            kind: "select",
            options: ["male", "female"],
        },
        {
            name: "role",
            label: "role",
            kind: "select",
            options: ["user", "admin"],
        },
        { name: "profileImage", label: "avatar", kind: "image" },
        { name: "coverImage", label: "banner", kind: "image" },
    ],
    load: (id) => AdminGet(`/user/${id}/admin`),
    save: (id, { password, ...data }) =>
        AdminSave("user", id, password ? { ...data, password } : data),
};
