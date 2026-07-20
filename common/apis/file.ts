import { apiUrlsTrans } from './tools/apiUrlsTrans';

// ====== 共享类型定义 ======

/** 文件/目录条目（文件列表中的一项） */
export interface FileEntry {
    /** 文件/目录名（不含路径） */
    name: string;
    /** 完整绝对路径 */
    path: string;
    /** 是否为目录 */
    isDirectory: boolean;
    /** 文件大小（字节），目录为 0 */
    size: number;
    /** 可读的文件大小格式（如 "1.23 MB"） */
    sizeFormatted: string;
    /** 最后修改时间（ISO 字符串） */
    modifiedAt: string;
    /** 扩展名（不含点，目录为空字符串） */
    extension: string;
    /** 是否隐藏文件 */
    isHidden: boolean;
}

/** 文件/目录详情属性 */
export interface FileProperties {
    /** 名称 */
    name: string;
    /** 完整绝对路径 */
    path: string;
    /** 是否为目录 */
    isDirectory: boolean;
    /** 文件大小（字节） */
    size: number;
    /** 可读文件大小 */
    sizeFormatted: string;
    /** 占用磁盘空间（字节），目录为子项数量 */
    blocks: number;
    /** 最后修改时间 */
    modifiedAt: string;
    /** 创建时间 */
    createdAt: string;
    /** 最后访问时间 */
    accessedAt: string;
    /** 扩展名 */
    extension: string;
    /** 权限字符串（如 "rw-r--r--"） */
    permissions: string;
    /** 是否隐藏 */
    isHidden: boolean;
    /** 如果是目录，子项数量 */
    childCount?: number;
}

/** 文件列表响应 */
export interface FileListResult {
    /** 当前目录的绝对路径 */
    currentPath: string;
    /** 父目录的绝对路径，若已是根目录则为 null */
    parentPath: string | null;
    /** 当前目录下的条目列表（目录在前，文件和目录各自按名称排序） */
    entries: FileEntry[];
    /** 当前目录的统计信息 */
    summary: {
        totalCount: number;
        dirCount: number;
        fileCount: number;
    };
}

// ====== API 契约定义 ======

export const fileApiUrls = apiUrlsTrans("file/", {
    /** 获取指定路径下的文件列表 */
    "list": {
        method: "GET",
        from: {} as {
            /** 目录路径（绝对路径或相对于服务器根），空字符串或 "/" 表示根目录 */
            path: string;
        },
        to: {} as FileListResult,
        auth: true
    },

    /** 获取上一级目录的路径 */
    "parent": {
        method: "GET",
        from: {} as {
            /** 当前路径 */
            path: string;
        },
        to: {} as {
            /** 父目录的绝对路径，已是根目录则返回原路径 */
            parentPath: string;
        },
        auth: true
    },

    /** 获取文件/目录的详细属性 */
    "properties": {
        method: "GET",
        from: {} as {
            /** 文件或目录路径 */
            path: string;
        },
        to: {} as FileProperties,
        auth: true
    },
});
