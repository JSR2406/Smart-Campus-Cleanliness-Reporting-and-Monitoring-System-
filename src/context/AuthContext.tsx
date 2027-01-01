import React, { createContext, useContext, useState, useEffect } from 'react';

interface User { id:number; name:string; email:string; role:'student'|'admin'|'staff'; }
interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string,user: User) => void;
  logout: () => void;
  loading: boolean;
}
const AuthContext=createContext<AuthContextType|undefined>(undefined);
export const AuthProvider=({children}:{children:React.ReactNode})=>{
  const [user,setUser]=useState<User|null>(null);
  const [token,setToken]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    // Invalidate old persistent/mock sessions. Trust only server-authenticated profile.
    localStorage.removeItem('token');localStorage.removeItem('user');
    const saved=sessionStorage.getItem('token');
    if(!saved){setLoading(false);return;}
    (async()=>{
      try{
        const response=await fetch('/api/auth/me',{headers:{Authorization:`Bearer ${saved}`}});
        if(!response.ok) throw new Error('Session unavailable');
        const verified=await response.json();
        if(!['student','staff','admin'].includes(verified.role))throw new Error('Role unavailable');
        if(active){setUser(verified);setToken(saved);}
      }catch{if(active)sessionStorage.removeItem('token');}
      finally{if(active)setLoading(false);}
    })();
    return()=>{active=false;};
  },[]);
  const login=(newToken:string,newUser:User)=>{
    if(!newToken||!['student','staff','admin'].includes(newUser?.role))throw new Error('Authentication unavailable.');
    setToken(newToken);setUser(newUser);sessionStorage.setItem('token',newToken);
  };
  const logout=()=>{setToken(null);setUser(null);sessionStorage.removeItem('token');};
  return <AuthContext.Provider value={{user,token,login,logout,loading}}>{children}</AuthContext.Provider>;
};
export const useAuth=()=>{
  const context=useContext(AuthContext);
  if(!context)throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
