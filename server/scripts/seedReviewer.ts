// Explicit local, empty reviewer SQLite database only; never call on startup.
import bcrypt from 'bcryptjs';
if(process.env.DATABASE_URL !== 'sqlite:./reviewer.sqlite') throw new Error('Use exactly sqlite:./reviewer.sqlite for reviewer fixtures.');
const pass=process.env.REVIEWER_PASSWORD;
if(!pass || pass.length<12 || Buffer.byteLength(pass)>72) throw new Error('Set an explicit REVIEWER_PASSWORD (12–72 bytes).');
const {sequelize}=await import('../config/database.js');
const {User}=await import('../models/index.js');
try {
  await sequelize.sync();
  if(await User.count()!==0)throw new Error('Reviewer database must be empty.');
  await sequelize.transaction(async transaction=>{
    for(const role of ['student','staff','admin']){
      await User.create({name:`Fictional ${role}`,email:`reviewer-${role}@example.org`,password:await bcrypt.hash(pass,12),role},{transaction});
    }
  });
  console.log('Fictional accounts created. Use reviewer-student@example.org, reviewer-staff@example.org, reviewer-admin@example.org with your chosen local password.');
}finally{await sequelize.close();}
