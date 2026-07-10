
import { injectable } from 'tsyringe';
import { DatabaseManager } from '../DatabaseManager';

export interface UserRow {
    id: number;
    username: string;
    password?: string; // 哈希后的密码
    role: 'admin' | 'user';
}

@injectable()
export class UserRepository {
    constructor(private dbManager: DatabaseManager) { }

    findByUsername(username: string): UserRow | undefined {
        return this.dbManager.db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined;
    }

    findById(id: number): UserRow | undefined {
        return this.dbManager.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    }

    create(username: string, passwordHash: string): number {
        // SQLite 违反 UNIQUE 约束时会抛出异常，Service 层负责捕获
        const info = this.dbManager.db.prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)')
            .run(username, passwordHash, 'user'); // 永远写死 'user' 角色
        return info.lastInsertRowid as number;
    }

    updateUsername(id: number, newUsername: string) {
        this.dbManager.db.prepare('UPDATE users SET username = ? WHERE id = ?').run(newUsername, id);
    }

    updatePassword(id: number, newPasswordHash: string) {
        this.dbManager.db.prepare('UPDATE users SET password = ? WHERE id = ?').run(newPasswordHash, id);
    }

    deleteById(id: number) {
        this.dbManager.db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }
}