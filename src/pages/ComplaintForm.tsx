import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, MapPin, Send, ArrowLeft, Loader2, Sparkles, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function ComplaintForm() {
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const token = sessionStorage.getItem('token');
      const formData = new FormData();
      formData.append('description', description);
      formData.append('location', location);

      const response = await fetch('/api/complaints/create', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        alert('Fictional report saved locally. No external campus complaint was sent.');
        navigate('/student-dashboard');
      } else {
        alert(data.message || 'Failed to submit report');
      }
    } catch (error) {
      alert('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="selection:bg-primary/20">
      <main className="p-4 md:p-8 max-w-2xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <motion.button 
            whileHover={{ x: -5 }}
            onClick={() => navigate(-1)} 
            className="mb-8 flex items-center gap-2 text-gray-400 hover:text-primary transition-colors font-black text-xs uppercase tracking-widest"
          >
            <ArrowLeft size={18} />
            Back to Dashboard
          </motion.button>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="card p-8 md:p-10 shadow-2xl shadow-primary/5 border-transparent hover:border-primary/10 transition-all"
          >
            <div className="mb-10">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={16} className="text-primary animate-pulse" />
                <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">New Report</span>
              </div>
              <h2 className="text-3xl font-black text-gray-900 mb-3 tracking-tight">Report an Issue</h2>
              <p className="text-sm text-gray-500 font-medium leading-relaxed">Help us keep the campus clean by reporting any issues you find. Use fictional test locations only.</p>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-8">
            <div role="note" className="rounded-xl p-4 bg-amber-50 text-amber-900 text-sm">Local synthetic reviewer workflow. Do not enter real student details or identifying locations. Photos are disabled; no external complaint is sent.</div>
            <div className="space-y-3">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Exact Location</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-gray-50 rounded-lg flex items-center justify-center group-focus-within:bg-primary/10 transition-colors">
                  <MapPin className="text-gray-400 group-focus-within:text-primary transition-colors" size={16} />
                </div>
                <input 
                  type="text" 
                  maxLength={160}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Block A, 2nd Floor Washroom"
                  className="input-field pl-14 h-14 font-bold text-sm"
                  required
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-1">Issue Description</label>
              <textarea 
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue in detail..."
                className="input-field h-40 resize-none py-5 font-bold text-sm leading-relaxed"
                required
              />
            </div>

            <motion.button 
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              type="submit" 
              disabled={loading}
              className="btn-primary w-full py-5 flex items-center justify-center gap-3 shadow-2xl shadow-primary/30 relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
              {loading ? (
                <Loader2 className="animate-spin" size={22} />
              ) : (
                <>
                  <Send size={20} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                  <span className="font-black tracking-widest uppercase text-xs">Save Local Example</span>
                </>
              )}
            </motion.button>
          </form>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-10 p-6 bg-white rounded-3xl border border-gray-100 flex gap-4 shadow-xl shadow-gray-200/50"
        >
          <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center flex-shrink-0">
            <Info className="text-primary" size={20} />
          </div>
          <div>
            <h4 className="text-xs font-black text-gray-900 uppercase tracking-widest mb-1">Priority Protocol</h4>
            <p className="text-[11px] text-gray-500 leading-relaxed font-medium">
              Sample priority is assigned by simple location keyword rules, not an urgency or safety assessment.
            </p>
          </div>
        </motion.div>
        </motion.div>
      </main>
    </div>
  );
}
