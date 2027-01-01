import express from 'express';
import multer from 'multer';
import { createComplaint, getMyComplaints, getAllComplaints, assignStaff, getStaffTasks, updateStatus, uploadProof, getAnalytics,getStaffList,submitFeedback,getStaffFeedback } from '../controllers/complaintController.js';
import { verifyToken, authorize } from '../middleware/auth.js';
const router=express.Router();
// Only small text-only multipart forms accepted. File parts are rejected before any disk write.
const textOnly=multer({limits:{files:0,fields:2,fieldSize:4096,parts:3}}).none();
router.post('/create',verifyToken,authorize(['student']),textOnly,createComplaint);
router.get('/my',verifyToken,authorize(['student']),getMyComplaints);
router.get('/all',verifyToken,authorize(['admin']),getAllComplaints);
router.post('/assign',verifyToken,authorize(['admin']),assignStaff);
router.get('/analytics',verifyToken,authorize(['admin']),getAnalytics);
router.get('/staff-list',verifyToken,authorize(['admin']),getStaffList);
router.get('/staff-tasks',verifyToken,authorize(['staff']),getStaffTasks);
// Photo handling is disabled, even for assigned staff.
router.post('/upload-proof',verifyToken,authorize(['staff']),textOnly,uploadProof);
router.patch('/status/:id',verifyToken,authorize(['staff','admin']),updateStatus);
router.post('/feedback',verifyToken,authorize(['student']),submitFeedback);
router.get('/staff/:staff_id/feedback',verifyToken,authorize(['admin']),getStaffFeedback);
export default router;
