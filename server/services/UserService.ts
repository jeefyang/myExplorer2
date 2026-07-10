import { injectable } from 'tsyringe';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRepository } from '../db/repositories/UserRepository';

// JWT 密钥，实际项目应放在 .env 环境变量中
const JWT_SECRET = 'my_super_secret_key';

@injectable()
export class UserService {
    constructor(private userRepo: UserRepository) { }

    // 延迟加载，避免循环依赖(例子)
    // constructor(
    //     @inject(delay(() => OrderService)) private orderService: OrderService
    // ) {}

    /** 登录并签发 Token */
    public login(username: string, password: string) {
        const user = this.userRepo.findByUsername(username);
        if (!user || !user.password) {
            return { err: "用户名或密码错误" };
        }

        // 比对密码明文和数据库中的哈希值
        const isValid = bcrypt.compareSync(password, user.password);
        if (!isValid) return { err: "用户名或密码错误" };

        // 签发 JWT Token，将用户 id 和 role 放入 Payload
        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

        return { data: { token, role: user.role } };
    }

    /** 创建普通用户 */
    public createUser(username: string, password: string) {
        if (username.length < 3 || password.length < 6) {
            return { err: "用户名至少3位，密码至少6位" };
        }

        try {
            const salt = bcrypt.genSaltSync(10);
            const hash = bcrypt.hashSync(password, salt);
            const userId = this.userRepo.create(username, hash);
            return { data: { userId } };
        } catch (error: any) {
            if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                return { err: "该用户名已被注册" };
            }
            return { err: "创建用户失败" };
        }
    }

    /** 修改用户名 */
    public updateUsername(userId: number, newUsername: string) {
        if (newUsername.length < 3) return { err: "新用户名过短" };
        try {
            this.userRepo.updateUsername(userId, newUsername);
            return { data: null };
        } catch (error: any) {
            return { err: "新用户名与已有用户重复" };
        }
    }

    /** 修改密码 */
    public updatePassword(userId: number, oldPassword: string, newPassword: string) {
        const user = this.userRepo.findById(userId);
        if (!user || !user.password) return { err: "用户不存在" };

        if (!bcrypt.compareSync(oldPassword, user.password)) {
            return { err: "原密码错误" };
        }

        const newHash = bcrypt.hashSync(newPassword, bcrypt.genSaltSync(10));
        this.userRepo.updatePassword(userId, newHash);
        return { data: null };
    }

    /** 删除用户 */
    public deleteUser(targetUserId: number) {
        // 防止超级管理员被误删
        const user = this.userRepo.findById(targetUserId);
        if (user?.role === 'admin') {
            return { err: "不能删除管理员账号" };
        }
        this.userRepo.deleteById(targetUserId);
        return { data: null };
    }
}