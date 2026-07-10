import { singleton } from 'tsyringe';
import Database, { Database as SQLiteDatabase, Transaction } from 'better-sqlite3';
import path from 'path';
import { dataFolderUrl, dbFile } from '@/common';

@singleton()
export class DatabaseManager {
    public readonly db: SQLiteDatabase;

    constructor() {
        const p = path.join(dataFolderUrl, dbFile);
        this.db = new Database(p);

        this.db.pragma('journal_mode = WAL');
        this.db.pragma('foreign_keys = ON');
        this.db.pragma('cache_size = 10000');

        // 删除了这里的 new Migrator()
    }

    public transaction<F extends (...args: any[]) => any>(fn: F): Transaction<F> {
        return this.db.transaction(fn);
    }

    public close(): void {
        this.db.close();
    }
}