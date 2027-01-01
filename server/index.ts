import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { sequelize } from './config/database.js';
import { createApp } from './app.js';

async function startServer(){
  const app=createApp();
  const port=Number(process.env.PORT || 3000);
  // Startup is not successful if local persistence is unavailable.
  await sequelize.sync();
  if(process.env.NODE_ENV!=='production'){
    const vite=await createViteServer({server:{middlewareMode:true},appType:'spa'});
    app.use(vite.middlewares);
  }else{
    const distPath=path.join(process.cwd(),'dist');
    app.use(express.static(distPath));
    app.get('*',(_req,res)=>res.sendFile(path.join(distPath,'index.html')));
  }
  app.listen(port,'127.0.0.1',()=>console.log('Local reviewer server ready'));
}
startServer().catch(()=>{console.error('Reviewer server startup failed');process.exitCode=1;});
