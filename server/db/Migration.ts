// src/database/Migration.ts
import { Database as SQLiteDatabase } from 'better-sqlite3';

export interface Migration {
    version: number;
    description: string;
    up: (db: SQLiteDatabase) => void;
    down?: (db: SQLiteDatabase) => void;  // 可选，但不提供则无法回滚
}