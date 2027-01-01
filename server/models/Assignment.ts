import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../config/database.js';

export class Assignment extends Model {
  declare id: number;
  declare complaint_id: number;
  declare staff_id: number;
  declare assigned_at: Date;
}

Assignment.init({
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  complaint_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
  staff_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
}, {
  sequelize,
  modelName: 'Assignment',
  createdAt: 'assigned_at',
  updatedAt: false,
});
