import React,{createContext,useCallback,useContext,useEffect,useMemo,useState} from 'react';
import {AppSettings,Language,Mosque} from '../types';
import {loadFavorites,loadSettings,saveFavorites,saveSettings} from '../services/storageService';
import {getNearbyMosques} from '../services/mosqueService';
import {selectNotificationMosque} from '../services/notificationService';
type Ctx={mosques:Mosque[];favorites:string[];settings:AppSettings;loading:boolean;toggleFavorite:(id:string)=>void;updateLanguage:(l:Language)=>void;updateRadius:(r:number)=>void;toggleNotifications:()=>void;notificationMosque:Mosque|null;refresh:()=>Promise<void>};
const DEFAULT:AppSettings={language:'en',radiusKm:1,notificationsEnabled:true};const Context=createContext<Ctx|undefined>(undefined);
export function AppProvider({children}:{children:React.ReactNode}){const [mosques,setMosques]=useState<Mosque[]>([]),[favorites,setFavorites]=useState<string[]>([]),[settings,setSettings]=useState(DEFAULT),[loading,setLoading]=useState(true);
 const refresh=useCallback(async()=>{setLoading(true);try{setMosques(await getNearbyMosques(settings.radiusKm));}finally{setLoading(false);}},[settings.radiusKm]);
 useEffect(()=>{(async()=>{const [f,s]=await Promise.all([loadFavorites(),loadSettings()]);setFavorites(f);if(s)setSettings(s);})();},[]);
 useEffect(()=>{refresh();},[refresh]);useEffect(()=>{saveFavorites(favorites).catch(()=>{});},[favorites]);useEffect(()=>{saveSettings(settings).catch(()=>{});},[settings]);
 const toggleFavorite=useCallback((id:string)=>setFavorites(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]),[]);
 const updateLanguage=useCallback((language:Language)=>setSettings(s=>({...s,language})),[]);const updateRadius=useCallback((radiusKm:number)=>setSettings(s=>({...s,radiusKm})),[]);const toggleNotifications=useCallback(()=>setSettings(s=>({...s,notificationsEnabled:!s.notificationsEnabled})),[]);
 const notificationMosque=useMemo(()=>selectNotificationMosque(mosques,favorites,settings.radiusKm),[mosques,favorites,settings.radiusKm]);
 const value=useMemo(()=>({mosques,favorites,settings,loading,toggleFavorite,updateLanguage,updateRadius,toggleNotifications,notificationMosque,refresh}),[mosques,favorites,settings,loading,toggleFavorite,updateLanguage,updateRadius,toggleNotifications,notificationMosque,refresh]);return <Context.Provider value={value}>{children}</Context.Provider>;}
export function useApp(){const v=useContext(Context);if(!v)throw new Error('useApp must be inside AppProvider');return v;}
