import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET || 'default_secret';

export const generateToken = (userId) => jwt.sign({ userId }, SECRET, { expiresIn: '7d' });
export const verifyToken = (token) => jwt.verify(token, SECRET);
