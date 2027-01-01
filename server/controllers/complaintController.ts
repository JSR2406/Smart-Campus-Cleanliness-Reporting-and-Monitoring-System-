import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { Complaint, User, Assignment, Feedback } from '../models/index.js';
import { sequelize } from '../config/database.js';

const idOf = (value: unknown): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  if (!/^[1-9]\d{0,9}$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};
const validText = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const only = (body: Record<string,unknown>, keys: string[]) => Object.keys(body).every(k=>keys.includes(k));
const failure = (res: Response) => res.status(503).json({ message: 'Complaint service unavailable' });
const unavailable = (res: Response) => res.status(404).json({ message: 'Complaint not found' });
// Legacy image URLs may be public links or generated placeholders. Never return them to browser.
const safeReport = (report: any) => {
  const value = typeof report.toJSON === 'function' ? report.toJSON() : report;
  const { user_id, ...rest } = value;
  return { ...rest, image_url: null, data_source: 'local_report_record', completion_evidence: 'not_independently_verified' };
};
export const createComplaint = async (req: AuthRequest, res: Response) => {
  const body = req.body || {};
  const { description, location } = body;
  if (!only(body,['description','location']) || !validText(description,1000) || !validText(location,160)) {
    return res.status(422).json({message:'Provide a location (1–160 characters) and description (1–1000 characters); no photo or identity data.'});
  }
  try {
    const loc = location.toLowerCase();
    const priority = loc.includes('washroom') || loc.includes('toilet') ? 'HIGH' : loc.includes('hostel') || loc.includes('dorm') ? 'MEDIUM' : 'LOW';
    const complaint = await Complaint.create({
      user_id:req.user!.id, description:description.trim(), location:location.trim(),
      image_url:null, status:'Pending', priority
    });
    res.status(201).json(safeReport(complaint));
  } catch { failure(res); }
};

export const getMyComplaints = async (req: AuthRequest,res:Response) => {
  try {
    const complaints = await Complaint.findAll({where:{user_id:req.user!.id}, include:[{model:Feedback,attributes:['rating','comment']}],order:[['created_at','DESC']],limit:200});
    res.json(complaints.map(safeReport));
  } catch { failure(res); }
};
export const getAllComplaints = async (req:AuthRequest,res:Response) => {
  try {
    const complaints=await Complaint.findAll({include:[{model:Assignment,include:[{model:User,as:'staff',attributes:['id','name']}]}],order:[['created_at','DESC']],limit:200});
    res.json(complaints.map(safeReport));
  } catch { failure(res); }
};
export const assignStaff = async (req:AuthRequest,res:Response) => {
  const body=req.body||{};
  const cid=idOf(body.complaint_id), sid=idOf(body.staff_id);
  if (!only(body,['complaint_id','staff_id']) || cid===null || sid===null) return res.status(422).json({message:'Valid report and staff IDs required'});
  try {
    const outcome = await sequelize.transaction(async transaction => {
      const staff=await User.findOne({where:{id:sid,role:'staff'},transaction});
      if(!staff) return 422;
      const complaint=await Complaint.findByPk(cid,{transaction});
      if(!complaint) return 404;
      if(complaint.status!=='Pending' || await Assignment.findOne({where:{complaint_id:cid},transaction})) return 409;
      const [updated]=await Complaint.update({status:'Assigned'},{where:{id:cid,status:'Pending'},transaction});
      if(updated!==1) return 409;
      await Assignment.create({complaint_id:cid,staff_id:sid},{transaction});
      return 200;
    });
    if(outcome!==200) return res.status(outcome).json({message:outcome===404?'Complaint not found':outcome===409?'Complaint is already assigned or not pending':'Valid staff account required'});
    res.json({message:'Staff assigned in this local record'});
  } catch { failure(res); }
};
export const getStaffTasks=async(req:AuthRequest,res:Response)=>{
  try {
    const assignments=await Assignment.findAll({where:{staff_id:req.user!.id},include:[{model:Complaint}],limit:200,order:[['assigned_at','DESC']]});
    res.json(assignments.map((a:any)=>a.Complaint).filter(Boolean).map(safeReport));
  } catch { failure(res); }
};
export const updateStatus=async(req:AuthRequest,res:Response)=>{
  const cid=idOf(req.params.id), body=req.body||{}, requested=body.status;
  if(cid===null || !only(body,['status']) || !['In Progress','Completed','Closed'].includes(requested)) return res.status(422).json({message:'Unsupported status'});
  try {
    const complaint=await Complaint.findByPk(cid);
    if(!complaint) return unavailable(res);
    const assignment=await Assignment.findOne({where:{complaint_id:cid}});
    if(req.user!.role==='staff' && (!assignment || assignment.staff_id!==req.user!.id)) return unavailable(res);
    const allowed=req.user!.role==='staff' ? (complaint.status==='Assigned'&&requested==='In Progress')||(complaint.status==='In Progress'&&requested==='Completed') :
      complaint.status==='Completed'&&requested==='Closed'&&!!assignment;
    if(!allowed) return res.status(409).json({message:'Status transition is not permitted'});
    const [updated]=await Complaint.update({status:requested,...(requested==='Completed'?{completed_at:new Date()}: {})},{where:{id:cid,status:complaint.status}});
    if(updated!==1) return res.status(409).json({message:'Report status changed; refresh and retry'});
    res.json(safeReport(await Complaint.findByPk(cid)));
  } catch { failure(res); }
};
export const uploadProof=async(req:AuthRequest,res:Response)=>{
  const cid=idOf(req.body?.complaint_id);
  if(cid===null) return res.status(422).json({message:'Valid report ID required'});
  try {
    const assignment=await Assignment.findOne({where:{complaint_id:cid,staff_id:req.user!.id}});
    if(!assignment) return unavailable(res);
    res.status(503).json({message:'Photo evidence storage disabled until private upload and verification are implemented; status unchanged'});
  }catch {failure(res);}
};
export const submitFeedback=async(req:AuthRequest,res:Response)=>{
  const body=req.body||{},cid=idOf(body.complaint_id),rating=body.rating,comment=body.comment ?? '';
  if(!only(body,['complaint_id','rating','comment'])||cid===null||!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.length>500) return res.status(422).json({message:'Provide a rating 1–5 and optional comment up to 500 characters'});
  try {
    const complaint=await Complaint.findOne({where:{id:cid,user_id:req.user!.id,status:'Closed'}});
    if(!complaint) return unavailable(res);
    const assignment=await Assignment.findOne({where:{complaint_id:cid}});
    if(!assignment) return res.status(409).json({message:'Report is not eligible for feedback'});
    if(await Feedback.findOne({where:{complaint_id:cid}})) return res.status(409).json({message:'Feedback already submitted'});
    const feedback=await Feedback.create({complaint_id:cid,staff_id:assignment.staff_id,rating,comment:comment.trim()});
    res.status(201).json({rating:feedback.rating,comment:feedback.comment});
  } catch(error:any) {
    if(error?.name==='SequelizeUniqueConstraintError') return res.status(409).json({message:'Feedback already submitted'});
    failure(res);
  }
};
export const getStaffFeedback=async(req:AuthRequest,res:Response)=>{
  const sid=idOf(req.params.staff_id);
  if(sid===null) return res.status(422).json({message:'Invalid staff ID'});
  try {res.json(await Feedback.findAll({where:{staff_id:sid},attributes:['id','rating','comment','created_at'],limit:200,order:[['created_at','DESC']]}));}
  catch{failure(res);}
};
export const getAnalytics=async(req:AuthRequest,res:Response)=>{
  try {
    const complaints=await Complaint.findAll({attributes:['location','status','created_at','completed_at']});
    const feedback=await Feedback.findAll({attributes:['rating']});
    const byLocation: Record<string,number>=Object.create(null),byStatus:Record<string,number>=Object.create(null);
    let totalHours=0,completedCount=0;
    for(const c of complaints){
      byLocation[c.location]=(byLocation[c.location]||0)+1;
      byStatus[c.status]=(byStatus[c.status]||0)+1;
      if(['Completed','Closed'].includes(c.status)&&c.completed_at&&c.created_at){
        const duration=(+new Date(c.completed_at)-+new Date(c.created_at))/3600000;
        if(Number.isFinite(duration)&&duration>=0){totalHours+=duration;completedCount++;}
      }
    }
    res.json({data_source:'local_report_records',completion_evidence:'staff_reported_not_independently_verified',
      total:complaints.length,completed:completedCount,byLocation,byStatus,
      avgSLA_hours:completedCount?Number((totalHours/completedCount).toFixed(2)):null,
      avgRating:feedback.length?Number((feedback.reduce((sum,f)=>sum+f.rating,0)/feedback.length).toFixed(1)):null,
      totalFeedback:feedback.length,heatmapData:Object.entries(byLocation).map(([location,count])=>({location,count}))});
  }catch{failure(res);}
};
export const getStaffList=async(req:AuthRequest,res:Response)=>{
  try{res.json(await User.findAll({where:{role:'staff'},attributes:['id','name'],order:[['id','ASC']],limit:200}));}
  catch{failure(res);}
};
