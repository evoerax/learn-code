import type { Folder, MdxFile, MetaJsonFile } from 'nextra'

function isObject(value: unknown): value is Record<PropertyKey, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isPageMapFolder(value: unknown): value is Folder {
    return (
        isObject(value) &&
        typeof value.name === 'string' &&
        typeof value.route === 'string' &&
        Array.isArray(value.children)
    )
}

export function isPageMapMeta(value: unknown): value is MetaJsonFile {
    return isObject(value) && isObject(value.data) && !('name' in value)
}

export function isPageMapMdx(value: unknown): value is MdxFile {
    return (
        isObject(value) &&
        typeof value.name === 'string' &&
        typeof value.route === 'string' &&
        !('children' in value)
    )
}
