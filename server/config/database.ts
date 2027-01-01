import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config({quiet:true});
const databaseUrl = process.env.DATABASE_URL || 'sqlite:./reviewer.sqlite';
if (!databaseUrl.startsWith('sqlite:')) throw new Error('Only a configured SQLite reviewer database is supported.');
const storage = databaseUrl.slice('sqlite:'.length);
if (!storage) throw new Error('SQLite storage path is required.');
export const sequelize = new Sequelize({ dialect: 'sqlite', storage, logging: false });
