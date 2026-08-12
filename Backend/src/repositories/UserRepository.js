import { eq } from 'drizzle-orm';
import db from '../config/db.js';
import { users } from '../db/schema.js';

export class UserRepository {
  async findByEmail(email, tx = db) {
    const results = await tx.select().from(users).where(eq(users.email, email.toLowerCase()));
    return results[0] || null;
  }

  async findById(id, tx = db) {
    const results = await tx.select().from(users).where(eq(users.id, id));
    return results[0] || null;
  }

  async createUser(userData, tx = db) {
    const [user] = await tx
      .insert(users)
      .values({
        fullName: userData.fullName,
        email: userData.email.toLowerCase(),
        passwordHash: userData.passwordHash,
      })
      .returning();
    return user;
  }

  async updateUser(id, updateData, tx = db) {
    const [updatedUser] = await tx
      .update(users)
      .set({
        ...updateData,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }
}

export const userRepository = new UserRepository();
