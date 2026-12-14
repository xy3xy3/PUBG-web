import {createElement, Languages, Crown, Link2, UserMinus, WifiOff, MountainSnow, Crosshair, Swords, Settings, UserRound, ChevronRight, ChevronsRight, ChevronDown, Signal, Volume2, VolumeX, X, Pencil, Plus, Users, Globe, Lock, RotateCcw, Upload, Download, RefreshCw, MapPin, Gamepad2, SlidersHorizontal, Backpack, Shield, HardHat, HeartPulse, Zap, Bomb, Target, Package, Trophy, Play, LogOut, Mouse, MoveRight, Copy, Check, Aperture, Plane, Radio, Bot, Eye, Skull, Minus, CirclePause, CircleDot, Navigation, TriangleAlert} from 'lucide'
import {CarFront,CircleParking,Maximize,Minimize,Power} from 'lucide'
import {t,language} from './i18n.js'
import type {Mode} from '@rift/game'
const shapes={Power,Maximize,Minimize,CarFront,Languages,Crown,Link2,UserMinus,WifiOff,MountainSnow,Crosshair,Swords,Settings,UserRound,ChevronRight,ChevronsRight,ChevronDown,Signal,Volume2,VolumeX,X,Pencil,Plus,Users,Globe,Lock,RotateCcw,Upload,Download,RefreshCw,MapPin,Gamepad2,SlidersHorizontal,Backpack,Shield,HardHat,HeartPulse,Zap,Bomb,Target,Package,Trophy,Play,LogOut,Mouse,MoveRight,Copy,Check,Aperture,Plane,Radio,Bot,Eye,Skull,Minus,CirclePause,CircleDot,CircleParking,Navigation,TriangleAlert}
export type Icon = keyof typeof shapes
const cache=new Map<string,string>()
export function icon(key:Icon,n=20){
  const id=key+n
  if(!cache.has(id)){
    const e=createElement(shapes[key])
    e.setAttribute('width',String(n))
    e.setAttribute('height',String(n))
    e.setAttribute('aria-hidden','true')
    cache.set(id,e.outerHTML)
  }
  return cache.get(id)!
}
export function tool(id:string,key:Icon,name:string){
  return `<button class="tool" data-do="${id}" aria-label="${t(name)}" title="${t(name)}">${icon(key)}</button>`
}
export function esc(s:string){
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
}
export const el = <T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T
export const modal = (title:string,body:string,wide=false,header='')=>{
  el('overlay').hidden=false
  el('overlay').innerHTML=`<section class="modal ${wide?'wide':''}" role="dialog" aria-label="${t(title)}"><div class="row heading"><h2>${t(title)}</h2>${header}${tool('close','X','Close')}</div>${body}</section>`
}
export const hide=()=>{el('overlay').hidden=true;el('overlay').innerHTML=''}
export const modes:Record<Mode,{title:string;icon:Icon}>={
  br:{get title(){return t('Battle Royale')},icon:'MountainSnow'},
  tdm:{get title(){return t('Team Deathmatch')},icon:'Swords'},
  ffa:{get title(){return t('Free for All')},icon:'Target'},
  training:{get title(){return t('Training Ground')},icon:'Crosshair'}
}
export function languagePicker(){
  return `<label class="languagePicker" title="${t('Language')}">${icon('Languages',18)}
    <select aria-label="${t('Language')}" data-language>
      <option value="en" ${language==='en'?'selected':''}>English</option>
      <option value="zh-CN" ${language==='zh-CN'?'selected':''}>简体中文</option>
    </select></label>`
}
let timer=0
export function toast(message:string){
  el('toast').textContent=t(message)
  clearTimeout(timer)
  timer=window.setTimeout(()=>el('toast').textContent='',3500)
}
export function choices(group:string,selected:string,list:string[],names=list){
  return `<div class="choices">${list.map((v,i)=>`<button data-do="${group}:${v}" aria-pressed="${v===selected}">${t(names[i])}</button>`).join('')}</div>`
}
