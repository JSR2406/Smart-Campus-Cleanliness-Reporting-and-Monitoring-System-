import express from 'express';
import authRoutes from './routes/authRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import { requireJwtSecret } from './middleware/auth.js';

export function createApp(){
  requireJwtSecret();
  const app=express();
  app.disable('x-powered-by');
  app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
  app.use(express.json({limit:'16kb'}));
  app.use('/api/auth',authRoutes);
  app.use('/api/complaints',complaintRoutes);
  app.use('/api',(_req,res)=>res.status(404).json({message:'API route not found'}));
  app.use((err:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
    if(err?.name==='MulterError') return res.status(422).json({message:'Photo uploads are disabled; use bounded text-only fields.'});
    if(err?.type==='entity.too.large') return res.status(413).json({message:'Request too large'});
    if(err?.type==='entity.parse.failed') return res.status(400).json({message:'Invalid JSON'});
    res.status(503).json({message:'Service unavailable'});
  });
  return app;
}
