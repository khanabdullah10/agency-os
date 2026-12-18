'use client';
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, CalendarDays, Trash2 } from 'lucide-react';
import { useMutation, useResource, useApp, isContentDeleteAuthorized } from '@/lib/api';
import { inputDate, label, code } from '@/lib/utils';
import { Button } from './ui/button';
import { Field, FormFooter, Loading, ErrorState, ImageUploadField, ColorPickerField, Modal } from './shared';
const offsets={script:8,shoot:5,edit:3,internal:3,clientFinal:2,ready:1};
const deadlines=(at:string,values:any=offsets)=>Object.fromEntries(Object.entries(values).map(([key,days])=>[key,new Date(new Date(at).getTime()-Number(days)*86400000).toISOString()]));
const emptyBrand={colors:'',fonts:'',logoUrl:'',assetsUrl:'',audience:'',competitors:'',pillars:'',tone:'',dos:'',donts:''};
const responsibilities=['smm','strategist','writer','designer','editor','videographer'];
export function CreateForm({kind,initial,onDone}:{kind:string;initial?:any;onDone:()=>void}){
 if(kind==='client')return <ClientForm initial={initial} onDone={onDone}/>;
 if(kind==='user')return <UserForm initial={initial} onDone={onDone}/>;
 if(kind==='profile')return <ProfileForm onDone={onDone}/>;
 if(kind==='task')return <TaskForm initial={initial} onDone={onDone}/>;
 if(kind==='drive')return <DriveForm initial={initial} onDone={onDone}/>;
 if(kind==='metrics')return <FeedMetricsForm initial={initial} onDone={onDone}/>;
 return <ContentForm initial={initial} onDone={onDone}/>;
}
export function ContentForm({initial,onDone}:{initial?:any;onDone:()=>void}){
 const {actor}=useApp(),{mutate,pending}=useMutation(),router=useRouter();
 const [deleteConfirm,setDeleteConfirm]=useState(false);
 const canDelete=isContentDeleteAuthorized(actor);
 const {data:clients,loading,error}=useResource<any[]>('/clients');
 const [d,setD]=useState<any>({clientId:'',title:'',platform:'Instagram',type:'Instagram Reel',pillar:'',publishAt:new Date(Date.now()+8*86400000).toISOString(),requiresShoot:false,assignees:{},notes:'',sharedCaption:'',sharedHashtags:'',...initial});
 const {data:client}=useResource(d.clientId?'/clients/'+d.clientId:null);
 const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(() => {
  if (initial?.platform) {
   return initial.platform.split(',').map((s: string) => s.trim()).filter(Boolean);
  }
  return ['Instagram'];
 });
 const [dates,setDates]=useState<any>(initial?.deadlines||deadlines(d.publishAt));
 useEffect(()=>{
  if(client&&!initial?.id){
   const team:any={};
   for(const r of responsibilities)team[r]=client.team?.find((t:any)=>t.responsibility===r)?.userId||'';
   setD((v:any)=>({...v,assignees:team}));
   setDates(deadlines(d.publishAt,client.deadlineOffsets));
   if(client.platforms?.length&&(!initial?.platform||selectedPlatforms.length===0)){
    setSelectedPlatforms(client.platforms);
   }
  }
 },[client?.id]);
 const set=(key:string,value:any)=>setD((v:any)=>({...v,[key]:value}));
 if(loading)return <Loading/>;if(error)return <ErrorState message={error}/>;

 const availablePlatforms = Array.from(new Set([
  ...(client?.platforms || []),
  'Instagram',
  'Facebook',
  'YouTube',
  'LinkedIn',
  'Google Business Profile',
  'TikTok',
  'X / Twitter',
  'Pinterest',
  'Other'
 ]));

 return <form onSubmit={async e=>{
  e.preventDefault();
  const finalPlatform = selectedPlatforms.join(', ') || 'Instagram';
  const cleanDates = Object.fromEntries(
   Object.entries(dates).filter(([k]) => k !== 'clientScript' && (d.requiresShoot || (k !== 'script' && k !== 'shoot')))
  );
  const cleanAssignees = Object.fromEntries(
   Object.entries(d.assignees).filter(([k, v]) => Boolean(v) && (d.requiresShoot || (k !== 'writer' && k !== 'videographer')))
  );
  const payload={
   title:d.title,
   platform:finalPlatform,
   type:d.type,
   pillar:d.pillar||'',
   publishAt:d.publishAt,
   requiresShoot:d.requiresShoot,
   assignees:cleanAssignees,
   notes:d.notes||'',
   deadlines:cleanDates,
   sharedCaption:d.sharedCaption||'',
   sharedHashtags:d.sharedHashtags||''
  };
  try{
   const result=await mutate(initial?.id?'/content/'+initial.id:'/content',initial?.id?{...payload,revision:initial.revision}:{...payload,clientId:d.clientId},initial?.id?'PATCH':'POST',initial?.id?'Content plan updated':'Your new content is ready');
   onDone();
   if(!initial?.id)router.push('/content/'+result.id);
  }catch{}
 }}>
 <div className="form-grid">
  <Field label="Client"><select value={d.clientId} onChange={e=>set('clientId',e.target.value)} required disabled={!!initial?.id}><option value="">Choose a client</option>{clients?.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
  <Field label="Content title"><input value={d.title} onChange={e=>set('title',e.target.value)} required minLength={3} maxLength={300} placeholder="Give this story a name"/></Field>
  <Field label="Format"><input list="content-formats" value={d.type} onChange={e=>set('type',e.target.value)} required/><datalist id="content-formats">{['Instagram Reel','Facebook Reel','YouTube Short','Long Video','Static Post','Carousel','Story','LinkedIn Post','Other Custom Type'].map(t=><option key={t}>{t}</option>)}</datalist></Field>
  <Field label="Content pillar"><input value={d.pillar||''} onChange={e=>set('pillar',e.target.value)} placeholder="Education, brand stories, community…"/></Field>
  <Field label="Publish date & time" hint="Shown in your device’s local timezone."><input type="datetime-local" required value={inputDate(d.publishAt)} onChange={e=>e.target.value&&set('publishAt',new Date(e.target.value).toISOString())}/></Field>
 </div>
 <div style={{marginTop:'12px',marginBottom:'12px'}}>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'6px'}}>
   <label style={{fontSize:'13px',fontWeight:600}}>Platforms</label>
   <small className="muted" style={{fontSize:'11px'}}>Select multiple platforms as needed</small>
  </div>
  <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
    {availablePlatforms.map(p=>{
    const isChecked=selectedPlatforms.includes(p);
    return (
     <label key={p} className="checkbox-label" style={{margin:0,padding:'7px 12px',borderRadius:'8px',border:isChecked?'1px solid var(--accent, #0284c7)':'1px solid var(--border-color)',background:isChecked?'rgba(2, 132, 199, 0.08)':'transparent',cursor:'pointer',display:'inline-flex',alignItems:'center',gap:'8px',fontSize:'12px',fontWeight:isChecked?600:400,whiteSpace:'nowrap',transition:'all 0.15s ease'}}>
      <input type="checkbox" checked={isChecked} onChange={e=>{
       if(e.target.checked){
        setSelectedPlatforms(prev=>[...prev,p]);
       } else {
        setSelectedPlatforms(prev=>{
         const next=prev.filter(x=>x!==p);
         return next.length>0?next:[p];
        });
       }
      }}/>
      <span style={{whiteSpace:'nowrap'}}>{p}</span>
     </label>
    );
   })}
  </div>
 </div>
 <label className="checkbox-label" style={{margin:'8px 0 16px 0',boxSizing:'border-box',width:'100%',padding:'10px 14px',borderRadius:'10px',border:d.requiresShoot?'1px solid var(--accent, #0284c7)':'1px solid var(--border-color)',background:d.requiresShoot?'rgba(2, 132, 199, 0.08)':'transparent',display:'flex',alignItems:'center',gap:'10px',cursor:'pointer'}}>
  <input type="checkbox" checked={d.requiresShoot} onChange={e=>set('requiresShoot',e.target.checked)}/>
  <span>
   <strong style={{display:'block',fontSize:'13px'}}>This content requires an on-location shoot</strong>
   <small className="muted" style={{fontSize:'11.5px'}}>{d.requiresShoot ? 'Requires scriptwriting, videographer, raw footage & shoot scheduling' : 'Direct digital design / editing workflow (no video script or shoot needed)'}</small>
  </span>
 </label>

 <div className="form-section-title">The team behind it</div>
 <div className="form-grid three">{(d.requiresShoot ? ['smm','strategist','writer','videographer','editor','designer'] : ['smm','strategist','designer','editor']).map(r=><Field key={r} label={r==='smm'?'Social media manager':r==='strategist'?'Content strategist':label(r)}><select value={d.assignees?.[r]||''} required={r==='smm'} onChange={e=>set('assignees',{...d.assignees,[r]:e.target.value})}><option value="">{r==='smm'?'Choose your SMM':'Assign later'}</option>{client?.team?.filter((t:any,i:number,arr:any[])=>arr.findIndex(x=>x.userId===t.userId)===i).map((t:any)=><option key={t.userId} value={t.userId}>{t.user.name}</option>)}</select></Field>)}</div>

 <div className="form-section-title" style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:'8px'}}>
  <span>Work backwards from publish day</span>
  <Button type="button" variant="ghost" size="sm" onClick={()=>setDates(deadlines(d.publishAt,client?.deadlineOffsets||offsets))}><CalendarDays size={13}/> Suggest deadlines</Button>
 </div>
 <div className="form-grid three">{Object.entries(dates).filter(([key])=>key!=='clientScript' && (d.requiresShoot || (key !== 'script' && key !== 'shoot'))).map(([key,value])=><Field label={label(key.replace(/([A-Z])/g,' $1'))} key={key}><input type="datetime-local" required value={inputDate(value as string)} onChange={e=>e.target.value&&setDates({...dates,[key]:new Date(e.target.value).toISOString()})}/></Field>)}</div>

 {!d.requiresShoot && (
  <div className="form-grid two" style={{marginTop:'8px'}}>
   <Field label="Post caption (optional)" hint="The copy and message to accompany the graphic">
    <textarea rows={3} value={d.sharedCaption||''} onChange={e=>set('sharedCaption',e.target.value)} placeholder="Write the post caption here..."/>
   </Field>
   <Field label="Hashtags (optional)" hint="Relevant tags for discovery">
    <textarea rows={3} value={d.sharedHashtags||''} onChange={e=>set('sharedHashtags',e.target.value)} placeholder="#branding #agency #growth"/>
   </Field>
  </div>
 )}

 <Field label="Internal brief & notes"><textarea value={d.notes||''} onChange={e=>set('notes',e.target.value)} rows={3} placeholder="What should the team know?"/></Field>
  <div style={{display:'flex',alignItems:'center',justifyContent:initial?.id&&canDelete?'space-between':'flex-end',gap:'10px',marginTop:'18px'}}>
   {initial?.id && canDelete && (
    <Button type="button" variant="outline" style={{color:'#ef4444',borderColor:'rgba(239,68,68,0.35)'}} onClick={()=>setDeleteConfirm(true)}>
     <Trash2 size={13}/> Delete deliverable
    </Button>
   )}
   <div style={{display:'flex',gap:'8px'}}>
    <Button variant="outline" type="button" onClick={onDone}>Cancel</Button>
    <Button disabled={pending} type="submit">{pending?'Saving…':initial?.id?'Save content plan':'Create content'}</Button>
   </div>
  </div>
  {deleteConfirm && (
   <Modal open={deleteConfirm} onOpenChange={setDeleteConfirm} title="Delete this content item?" description="Are you sure you want to permanently delete this content deliverable?">
    <div className="form-footer">
     <Button variant="outline" type="button" onClick={()=>setDeleteConfirm(false)}>Cancel</Button>
     <Button disabled={pending} type="button" style={{background:'#dc2626',color:'#fff'}} onClick={async()=>{try{await mutate('/content/'+initial.id,undefined,'DELETE','Content deleted');setDeleteConfirm(false);onDone();router.push('/content');}catch{}}}>{pending?'Deleting…':'Delete content'}</Button>
    </div>
   </Modal>
  )}
 </form>;
}
function ClientForm({initial,onDone}:{initial?:any;onDone:()=>void}){
 const {mutate,pending}=useMutation(),{data:users}=useResource<any[]>('/users'),router=useRouter();
 const [step,setStep]=useState(0),[createLogin,setCreateLogin]=useState(false),[login,setLogin]=useState({name:'',email:'',password:'',avatarUrl:''});
 const [d,setD]=useState<any>({name:'',industry:'',website:'',contactName:'',email:'',phone:'',whatsapp:'',address:'',packageName:'Growth',deliverables:{Reels:8,Posts:8,Stories:12},platforms:['Instagram'],notes:'',color:'#0284c7',avatarUrl:null,team:[],approvalRules:{smm:true,admin:false,superAdmin:false,client:true},deadlineOffsets:offsets,socialAccounts:initial?.accounts||[],...initial,brand:{...emptyBrand,...initial?.brand}});
 const set=(k:string,v:any)=>setD((x:any)=>({...x,[k]:v}));
 const fields=(entries:string[][])=>entries.map(([key,title,type])=><Field key={key} label={title}><input type={type||'text'} value={d[key]||''} onChange={e=>set(key,e.target.value)} required={['name','industry','contactName','email'].includes(key)} minLength={['name','contactName'].includes(key)?2:undefined}/></Field>);
 return <form onSubmit={async e=>{e.preventDefault();if(step<4){setStep(s=>s+1);return;}const payload:any=Object.fromEntries(['name','industry','website','contactName','email','phone','whatsapp','address','packageName','deliverables','platforms','brand','notes','color','avatarUrl','approvalRules','deadlineOffsets'].map(k=>[k,d[k]]));payload.team=d.team.map((t:any)=>({userId:t.userId,responsibility:t.responsibility}));payload.deadlineOffsets = Object.fromEntries(Object.entries(d.deadlineOffsets).filter(([k]) => k !== 'clientScript'));
    payload.socialAccounts=d.socialAccounts.map((s:any)=>({platform:s.platform,handle:s.handle,url:s.url||''}));if(createLogin&&!initial?.id)payload.login={name:login.name,email:login.email,password:login.password,...(login.avatarUrl?{avatarUrl:login.avatarUrl}:{})};try{const result=await mutate(initial?.id?'/clients/'+initial.id:'/clients',payload,initial?.id?'PATCH':'POST',initial?.id?'Client workspace updated':'A new client workspace is ready');onDone();if(!initial?.id)router.push('/clients/'+result.id);}catch{}}}>
 <div className="wizard-steps">{['The basics','The plan','The brand','The team','The workspace'].map((s,i)=><div key={s} className={`wizard-step ${step===i?'active':step>i?'complete':''}`} onClick={()=>setStep(i)} role="button" tabIndex={0}><span className="step-num">{step>i?<Check size={12} strokeWidth={2.5}/>:i+1}</span><small className="step-label">{s}</small></div>)}</div>
 {step===0&&<><h3>Let’s get to know them.</h3><ImageUploadField label="Brand logo / mark" value={d.avatarUrl} onChange={v=>set('avatarUrl',v)} name={d.name||'Brand'} shape="square" hint="Client mark shown across workspace cards and headers"/><div className="form-grid">{fields([['name','Company name'],['industry','Industry'],['website','Website','url'],['contactName','Primary contact'],['email','Contact email','email'],['phone','Phone','tel'],['whatsapp','WhatsApp number','tel'],['address','Address']])}</div><ColorPickerField value={d.color} onChange={v=>set('color',v)}/></>}
 {step===1&&<><h3>What are we creating together?</h3><Field label="Monthly package"><input value={d.packageName} onChange={e=>set('packageName',e.target.value)} required/></Field><div className="form-grid three">{Object.entries(d.deliverables).map(([key,value])=><Field key={key} label={key+' per month'}><input type="number" min={0} max={10000} value={value as number} onChange={e=>set('deliverables',{...d.deliverables,[key]:Number(e.target.value)})}/></Field>)}</div><div className="form-section-title">Platforms</div><div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>{['Instagram','Facebook','YouTube','LinkedIn','Google Business Profile'].map(p=>{const isChecked=d.platforms.includes(p);return <label className="checkbox-label" key={p} style={{margin:0,padding:'7px 12px',borderRadius:'8px',cursor:'pointer',display:'inline-flex',alignItems:'center',gap:'8px',whiteSpace:'nowrap',border:isChecked?'1px solid var(--accent, #0284c7)':'1px solid var(--border-color)',background:isChecked?'rgba(2, 132, 199, 0.08)':'transparent'}}><input type="checkbox" checked={isChecked} onChange={e=>set('platforms',e.target.checked?[...d.platforms,p]:d.platforms.filter((x:string)=>x!==p))}/><span style={{whiteSpace:'nowrap'}}>{p}</span></label>;})}</div>{d.platforms.map((p:string)=><Field key={p} label={p+' handle'}><input placeholder="@brandname" value={d.socialAccounts.find((s:any)=>s.platform===p)?.handle||''} onChange={e=>set('socialAccounts',[...d.socialAccounts.filter((s:any)=>s.platform!==p),{platform:p,handle:e.target.value}])}/></Field>)}</>}
 {step===2&&<><h3>A feel for their world.</h3><div className="form-grid">{Object.entries({colors:'Brand colors',fonts:'Fonts',logoUrl:'Logo Drive URL',assetsUrl:'Brand assets Drive URL',audience:'Target audience',competitors:'Competitors',pillars:'Content pillars',tone:'Brand tone',dos:'Brand do’s',donts:'Brand don’ts'}).map(([key,title])=><Field key={key} label={title}>{['audience','dos','donts'].includes(key)?<textarea rows={2} value={d.brand[key]} onChange={e=>set('brand',{...d.brand,[key]:e.target.value})}/>:<input value={d.brand[key]} type={key.endsWith('Url')?'url':'text'} onChange={e=>set('brand',{...d.brand,[key]:e.target.value})}/>}</Field>)}</div></>}
 {step===3&&<><h3>Bring the right people together.</h3><p className="muted">The dedicated SMM will coordinate content, reviews, and publishing.</p><div className="form-grid">{[...responsibilities,'other'].map(r=><Field key={r} label={r==='smm'?'Dedicated social media manager':r==='strategist'?'Content strategist':label(r)}><select required={r==='smm'} value={d.team.find((t:any)=>t.responsibility===r)?.userId||''} onChange={e=>set('team',[...d.team.filter((t:any)=>t.responsibility!==r),...(e.target.value?[{userId:e.target.value,responsibility:r}]:[])])}><option value="">Choose a team member</option>{users?.filter(u=>u.active&&!u.role.isClient).map(u=><option key={u.id} value={u.id}>{u.name} · {u.role.name}</option>)}</select></Field>)}</div><Field label="Internal notes"><textarea rows={3} value={d.notes||''} onChange={e=>set('notes',e.target.value)}/></Field></>}
 {step===4&&<><div className="onboarding-summary"><span style={{background:d.color}}>{d.name.slice(0,1)}</span><div><h3>{d.name||'Your new client'}</h3><p>{d.packageName} · {d.platforms.join(', ')}</p></div></div><div className="form-section-title">Their approval journey</div><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))',gap:'8px'}}>{Object.entries({smm:'SMM review (always required)',admin:'Admin review',superAdmin:'Super Admin review',client:'Client review'}).map(([key,title])=><label className="checkbox-label" key={key} style={{margin:0,padding:'8px 12px',whiteSpace:'nowrap',display:'inline-flex',alignItems:'center',gap:'8px'}}><input type="checkbox" disabled={key==='smm'} checked={d.approvalRules[key]} onChange={e=>set('approvalRules',{...d.approvalRules,[key]:e.target.checked})}/><span style={{whiteSpace:'nowrap'}}>{title}</span></label>)}</div><div className="form-section-title">Deadline defaults <small>Days before publishing</small></div><div className="form-grid three">{Object.entries(d.deadlineOffsets).filter(([key])=>key!=='clientScript').map(([key,value])=><Field key={key} label={label(key.replace(/([A-Z])/g,' $1'))}><input type="number" min={0} max={365} value={value as number} onChange={e=>set('deadlineOffsets',{...d.deadlineOffsets,[key]:Number(e.target.value)})}/></Field>)}</div>{!initial?.id&&<><label className="checkbox-label"><input type="checkbox" checked={createLogin} onChange={e=>{setCreateLogin(e.target.checked);setLogin(v=>({...v,name:d.contactName,email:d.email}));}}/>Create the client’s login now</label>{createLogin&&<div className="form-grid"><ImageUploadField label="Client profile image" value={login.avatarUrl} onChange={val=>setLogin(l=>({...l,avatarUrl:val||''}))} name={login.name||d.contactName||'Client'} hint="Visible in the client's profile widget and topbar when they sign in"/>{Object.entries({name:'Client’s name',email:'Login email',password:'Temporary password (12+ characters)'}).map(([key,title])=><Field key={key} label={title}><input type={key==='password'?'password':key==='email'?'email':'text'} minLength={key==='password'?12:undefined} value={(login as any)[key]} required onChange={e=>setLogin({...login,[key]:e.target.value})}/></Field>)}<p className="muted full-width">Share the temporary credentials securely. The client will choose a new password on first sign-in.</p></div>}</>}</>}
 <div className="form-footer">{step>0?<Button variant="outline" type="button" onClick={()=>setStep(s=>s-1)}><ChevronLeft size={15}/> Back</Button>:<Button variant="outline" type="button" onClick={onDone}>Cancel</Button>}<Button disabled={pending} type="submit">{pending?'Saving…':step<4?'Continue':initial?.id?'Save workspace':'Create workspace'}<ChevronRight size={15}/></Button></div></form>;
}
function TaskForm({initial,onDone}:{initial?:any;onDone:()=>void}){
 const {actor}=useApp(),{mutate,pending}=useMutation(),{data:clients}=useResource<any[]>('/clients'),{data:users}=useResource<any[]>('/users'),{data:content}=useResource<any[]>('/content');
 const [client,setClient]=useState(initial?.clientId||'');
 return <form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const d:any={title:f.get('title'),description:f.get('description'),clientId:client,assigneeId:f.get('assigneeId'),priority:f.get('priority'),dueAt:new Date(f.get('dueAt') as string).toISOString()};if(f.get('startsAt'))d.startsAt=new Date(f.get('startsAt') as string).toISOString();if(f.get('contentId'))d.contentId=Number(f.get('contentId'));if(f.get('driveUrl'))d.driveUrl=f.get('driveUrl');try{await mutate('/tasks',d,'POST','Task assigned');onDone();}catch{}}}>
 <Field label="Task title"><input name="title" minLength={3} required placeholder="What needs to happen?"/></Field><Field label="Description"><textarea name="description" rows={3}/></Field><div className="form-grid"><Field label="Client"><select value={client} onChange={e=>setClient(e.target.value)} required><option value="">Choose a client</option>{clients?.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Related content"><select name="contentId" defaultValue={initial?.contentId||''}><option value="">General client task</option>{content?.filter(c=>c.clientId===client).map(c=><option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}</select></Field><Field label="Assign to"><select name="assigneeId" required><option value="">Choose a person</option>{users?.filter(u=>u.active&&!u.role.isClient&&(!u.role.isSuperAdmin||actor.isSuperAdmin)&&(u.role.isSuperAdmin||u.teams.some((t:any)=>t.clientId===client))).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></Field><Field label="Priority"><select name="priority" defaultValue="MEDIUM">{['LOW','MEDIUM','HIGH','URGENT'].map(p=><option value={p} key={p}>{label(p)}</option>)}</select></Field><Field label="Start date"><input type="datetime-local" name="startsAt"/></Field><Field label="Deadline"><input name="dueAt" type="datetime-local" required defaultValue={inputDate(new Date(Date.now()+86400000))}/></Field></div><Field label="Reference URL"><input type="url" name="driveUrl" placeholder="https://…"/></Field><FormFooter pending={pending} onCancel={onDone} submit="Create & assign task"/></form>;
}
function DriveForm({initial,onDone}:{initial?:any;onDone:()=>void}){
 const {mutate,pending}=useMutation(),{data:clients}=useResource<any[]>('/clients'),{data:content}=useResource<any[]>('/content'),{data:tasks}=useResource<any[]>('/tasks');
 const [client,setClient]=useState(initial?.clientId||''),[cid,setCid]=useState(String(initial?.contentId||''));
 return <form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const d:any={clientId:client,title:f.get('title'),url:f.get('url'),category:f.get('category'),clientVisible:f.get('clientVisible')==='on'};if(cid)d.contentId=Number(cid);if(f.get('taskId'))d.taskId=f.get('taskId');if(f.get('revisionId'))d.revisionId=f.get('revisionId');try{await mutate('/drive',d,'POST','Drive link connected');onDone();}catch{}}}><Field label="Link title"><input name="title" required placeholder="Brand assets, first cut, or shoot references…"/></Field><Field label="Google Drive URL"><input type="url" name="url" required placeholder="https://drive.google.com/…"/></Field><div className="form-grid"><Field label="Client"><select required value={client} onChange={e=>{setClient(e.target.value);setCid('');}}><option value="">Choose a client</option>{clients?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Content"><select value={cid} onChange={e=>setCid(e.target.value)}><option value="">Client-level link</option>{content?.filter(c=>c.clientId===client).map(c=><option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}</select></Field><Field label="Category"><select name="category" defaultValue={initial?.category || 'Brand Asset'}>{['Brand Asset','Reference','Carousel Slide','Script','Raw Footage','Final Video','Graphic','Document','Report','Other'].map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Task (optional)"><select name="taskId"><option value="">No task</option>{tasks?.filter(t=>t.clientId===client&&(!cid||t.contentId===Number(cid))).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></Field></div><Field label="Revision ID (optional)"><input name="revisionId" placeholder="Connect to a specific revision"/></Field><label className="checkbox-label"><input type="checkbox" name="clientVisible"/> Make this link visible to the client</label><div className="info-note">Your media stays in Google Drive. Agency OS stores the link and its context.</div><FormFooter pending={pending} onCancel={onDone} submit="Add Drive link"/></form>;
}
function UserForm({initial,onDone}:{initial?:any;onDone:()=>void}){
 const {actor}=useApp(),{mutate,pending}=useMutation(),{data:roles}=useResource<any[]>('/roles'),{data:clients}=useResource<any[]>('/clients'),{data:permissions}=useResource<any[]>(actor.isSuperAdmin?'/roles/permissions':null);

 // Base roles are single-discipline roles (deduplicated by name so no duplicate role checkbox ever appears)
 const baseRoles = useMemo(() => {
  const map = new Map<string, any>();
  (roles || []).forEach((r: any) => {
   if (r.systemKey || !r.name.includes(',')) {
    if (!map.has(r.name)) {
     map.set(r.name, r);
    }
   }
  });
  return Array.from(map.values());
 }, [roles]);

 const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
 const [initializedUserId, setInitializedUserId] = useState<string | null>(null);

 // Comprehensive canonical role key mapping for foolproof matching
 const ROLE_CANONICAL_KEYS: Record<string, string> = {
  'smm': 'SMM',
  'social media manager': 'SMM',
  'social media': 'SMM',
  'content strategist': 'CONTENT_STRATEGIST',
  'content_strategist': 'CONTENT_STRATEGIST',
  'strategist': 'CONTENT_STRATEGIST',
  'writer': 'WRITER',
  'script writer': 'WRITER',
  'script': 'WRITER',
  'videographer': 'VIDEOGRAPHER',
  'video': 'VIDEOGRAPHER',
  'designer': 'DESIGNER',
  'graphic designer': 'DESIGNER',
  'graphics': 'DESIGNER',
  'editor': 'EDITOR',
  'video editor': 'EDITOR',
  'developer': 'DEVELOPER',
  'dev': 'DEVELOPER',
  'employee': 'EMPLOYEE',
  'admin': 'ADMIN',
  'super admin': 'SUPER_ADMIN',
  'super_admin': 'SUPER_ADMIN',
  'client': 'CLIENT'
 };

 useEffect(() => {
  if (!roles?.length) return;
  const currentKey = initial?.id ? String(initial.id) + '-' + String(initial.roleId || '') : 'new';
  if (initializedUserId !== currentKey) {
   if (!initial?.id && !initial?.roleId) {
    const defaultRole = baseRoles.find((r: any) => r.name === 'Employee' || r.systemKey === 'EMPLOYEE') || baseRoles[0];
    setSelectedRoleIds(defaultRole ? [defaultRole.id] : []);
   } else {
    // Collect all tokens from the user's role names / keys
    const tokens: string[] = [];
    if (initial?.role?.name) tokens.push(...initial.role.name.split(',').map((s: string) => s.trim().toLowerCase()));
    if (initial?.role?.systemKey) tokens.push(initial.role.systemKey.trim().toLowerCase());
    if (initial?.roleName) tokens.push(...initial.roleName.split(',').map((s: string) => s.trim().toLowerCase()));
    if (initial?.roleId) {
     const foundRole = (roles || []).find((x: any) => x.id === initial.roleId);
     if (foundRole?.name) tokens.push(...foundRole.name.split(',').map((s: string) => s.trim().toLowerCase()));
     if (foundRole?.systemKey) tokens.push(foundRole.systemKey.trim().toLowerCase());
    }
    const userRoleTokens = [...new Set(tokens.filter(Boolean))];
    const userCanonicalKeys = new Set(userRoleTokens.map(t => ROLE_CANONICAL_KEYS[t] || t.toUpperCase()));

    // Match against baseRoles
    const matched = baseRoles.filter((r: any) => {
     if (r.id === initial?.roleId) return true;
     const rCanonical = ROLE_CANONICAL_KEYS[r.name.toLowerCase().trim()] || (r.systemKey ? r.systemKey.toUpperCase() : r.name.toUpperCase());
     if (userCanonicalKeys.has(rCanonical)) return true;
     if (userRoleTokens.includes(r.name.toLowerCase().trim())) return true;
     if (r.systemKey && userRoleTokens.includes(r.systemKey.toLowerCase().trim())) return true;
     return false;
    }).map((r: any) => r.id);

    if (matched.length > 0) {
     setSelectedRoleIds([...new Set(matched)] as string[]);
    } else if (initial?.roleId) {
     setSelectedRoleIds([initial.roleId]);
    }
   }
   setInitializedUserId(currentKey);
  }
 }, [roles, initial?.id, initial?.roleId, baseRoles, initializedUserId]);

 const [avatarUrl,setAvatarUrl]=useState<string|null>(initial?.avatarUrl||null);
 const [customEnabled,setCustomEnabled]=useState(Boolean(initial?.permissions?.length));
 const [whatsappOptIn,setWhatsappOptIn]=useState<boolean>(Boolean(initial?.whatsappOptIn));
 const [active,setActive]=useState<boolean>(initial?.id ? Boolean(initial?.active) : true);
 const [customPerms,setCustomPerms]=useState<Record<string,boolean>>(()=>{
  const map:Record<string,boolean>={};
  if(initial?.permissions){
   for(const p of initial.permissions){
    map[p.permissionKey]=p.allowed;
   }
  }
  return map;
 });

 const selectedRoleObjs = (roles || []).filter((r: any) => selectedRoleIds.includes(r.id));
 const hasSuperAdmin = selectedRoleObjs.some((r: any) => r.isSuperAdmin);
 const hasClient = selectedRoleObjs.some((r: any) => r.isClient);

 const defaultRolePermKeys = new Set(
  selectedRoleObjs.flatMap((r: any) => r.permissions?.map((p: any) => p.permissionKey) || [])
 );

 const isPermAllowed=(key:string)=>{
  if(customPerms[key]!==undefined) return customPerms[key];
  return defaultRolePermKeys.has(key);
 };

 const togglePerm=(key:string)=>{
  const current=isPermAllowed(key);
  setCustomPerms(prev=>({...prev,[key]:!current}));
 };

 return <form onSubmit={async e=>{
  e.preventDefault();
  if (selectedRoleIds.length === 0) return;
  const f=new FormData(e.currentTarget);
  const d:any={
   name:f.get('name'),
   email:f.get('email'),
   roleId:selectedRoleIds[0],
   roleIds:selectedRoleIds,
   avatarUrl,
   phone:f.get('phone')||'',
   whatsapp:f.get('whatsapp')||'',
   whatsappOptIn
  };
  if(initial?.id) d.active=active;
  else{
   d.password=f.get('password');
   if(f.get('clientId')) d.clientId=f.get('clientId');
  }
  if(actor.isSuperAdmin&&!hasSuperAdmin){
   if(customEnabled){
    const permsPayload=(permissions||[])
     .filter(p=>isPermAllowed(p.key)!==defaultRolePermKeys.has(p.key))
     .map(p=>({key:p.key,allowed:isPermAllowed(p.key)}));
    d.permissions=permsPayload;
   }else if(initial?.id&&initial?.permissions?.length){
    d.permissions=[];
   }
  }
  try{
   await mutate(initial?.id?'/users/'+initial.id:'/users',d,initial?.id?'PATCH':'POST',initial?.id?'Team member updated':'Account created');
   onDone();
  }catch{}
 }}>
  <ImageUploadField label="Profile photo" value={avatarUrl} onChange={setAvatarUrl} name={initial?.name||'Team member'} hint="Displayed on tasks, comments, conversations, and header"/>
  <div className="form-grid">
   <Field label="Full name"><input name="name" required minLength={2} defaultValue={initial?.name}/></Field>
   <Field label="Email"><input name="email" type="email" required defaultValue={initial?.email}/></Field>
   {!initial?.id&&<Field label="Temporary password"><input name="password" type="password" minLength={12} required autoComplete="new-password"/></Field>}
   <Field label="Phone"><input name="phone" type="tel" defaultValue={initial?.phone}/></Field>
   <Field label="WhatsApp number"><input name="whatsapp" type="tel" defaultValue={initial?.whatsapp}/></Field>
  </div>
  <div style={{gridColumn:'1 / -1',margin:'8px 0 12px 0'}}>
   <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:'6px',marginBottom:'8px'}}>
    <label style={{fontSize:'13px',fontWeight:600}}>Roles (Select all that apply)</label>
    <small className="muted" style={{fontSize:'11px'}}>A user can have multiple roles (e.g. Videographer + Graphic Designer)</small>
   </div>
   <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
    {baseRoles.filter((r: any) => !r.isSuperAdmin || actor.isSuperAdmin).map((r: any) => {
     const isChecked = selectedRoleIds.includes(r.id);
     return (
      <label
       key={r.id}
       className="checkbox-label"
       style={{
        margin: 0,
        padding: '8px 12px',
        borderRadius: '8px',
        border: isChecked ? '1px solid var(--accent, #0284c7)' : '1px solid var(--border-color)',
        background: isChecked ? 'rgba(2, 132, 199, 0.08)' : 'transparent',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '12.5px',
        fontWeight: isChecked ? 600 : 400,
        transition: 'all 0.15s ease'
       }}
      >
       <input
        type="checkbox"
        checked={isChecked}
        onChange={e => {
         if (r.isClient) {
          setSelectedRoleIds(e.target.checked ? [r.id] : []);
         } else {
          // Keep only selected base non-client role IDs, excluding r.id
          const currentBaseIds = selectedRoleIds.filter(id => {
           const found = baseRoles.find((x: any) => x.id === id);
           return found && !found.isClient && found.id !== r.id;
          });
          if (e.target.checked) {
           setSelectedRoleIds([...currentBaseIds, r.id]);
          } else {
           setSelectedRoleIds(currentBaseIds);
          }
         }
         if (!initial?.id) setCustomPerms({});
        }}
       />
       <span>{r.name}</span>
      </label>
     );
    })}
   </div>
   {selectedRoleIds.length === 0 && (
    <span style={{fontSize:'11px',color:'#ef4444',marginTop:'6px',display:'block'}}>
     Please select at least one role.
    </span>
   )}
  </div>
  {!initial?.id&&hasClient&&<Field label="Client workspace"><select name="clientId" required><option value="">Choose a client</option>{clients?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
  <div className="user-options-grid" style={{display:'grid',gridTemplateColumns:initial?.id?'repeat(auto-fit, minmax(220px, 1fr))':'1fr',gap:'10px',margin:'12px 0 16px 0',width:'100%'}}>
   <label
    className="checkbox-label"
    style={{
     margin: 0,
     padding: '10px 14px',
     borderRadius: '10px',
     border: whatsappOptIn ? '1px solid var(--accent, #0284c7)' : '1px solid var(--border-color)',
     background: whatsappOptIn ? 'rgba(2, 132, 199, 0.08)' : 'transparent',
     cursor: 'pointer',
     display: 'flex',
     alignItems: 'center',
     gap: '10px',
     fontSize: '12.5px',
     fontWeight: whatsappOptIn ? 600 : 400,
     transition: 'all 0.15s ease',
     width: '100%',
     boxSizing: 'border-box'
    }}
   >
    <input
     type="checkbox"
     name="whatsappOptIn"
     checked={whatsappOptIn}
     onChange={e => setWhatsappOptIn(e.target.checked)}
    />
    <span>This person has opted in to WhatsApp notifications</span>
   </label>

   {initial?.id && (
    <label
     className="checkbox-label"
     style={{
      margin: 0,
      padding: '10px 14px',
      borderRadius: '10px',
      border: active ? '1px solid var(--accent, #0284c7)' : '1px solid var(--border-color)',
      background: active ? 'rgba(2, 132, 199, 0.08)' : 'transparent',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      fontSize: '12.5px',
      fontWeight: active ? 600 : 400,
      transition: 'all 0.15s ease',
      width: '100%',
      boxSizing: 'border-box'
     }}
    >
     <input
      type="checkbox"
      name="active"
      checked={active}
      onChange={e => setActive(e.target.checked)}
     />
     <span>Account active</span>
    </label>
   )}
  </div>

  {actor.isSuperAdmin&&selectedRoleIds.length>0&&!hasSuperAdmin&&(
   <div style={{marginTop:'16px',borderTop:'1px solid var(--border-color)',paddingTop:'16px'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:'8px',marginBottom:'8px'}}>
     <div>
      <strong style={{fontSize:'13px',display:'block'}}>Custom Granular Permissions</strong>
      <small className="muted" style={{fontSize:'11px'}}>Super Admin override: grant or revoke individual permissions beyond the base role defaults.</small>
     </div>
     <label className="checkbox-label" style={{margin:0,padding:0,border:0,cursor:'pointer',display:'flex',alignItems:'center',gap:'8px'}}>
      <input type="checkbox" checked={customEnabled} onChange={e=>{
       setCustomEnabled(e.target.checked);
       if(e.target.checked&&Object.keys(customPerms).length===0){
        const initMap:Record<string,boolean>={};
        (permissions||[]).forEach(p=>{initMap[p.key]=defaultRolePermKeys.has(p.key);});
        setCustomPerms(initMap);
       }
      }}/>
      <span style={{fontSize:'12px',fontWeight:600}}>Customize permissions</span>
     </label>
    </div>
    {customEnabled&&(
     <div style={{background:'var(--background)',borderRadius:'12px',padding:'12px 16px',border:'1px solid var(--border-color)',marginTop:'8px'}}>
      <div style={{display:'flex',gap:'8px',justifyContent:'flex-end',alignItems:'center',flexWrap:'wrap',marginBottom:'10px'}}>
       <button type="button" className="text-button" style={{fontSize:'11px',color:'var(--accent)',cursor:'pointer'}} onClick={()=>{const m:Record<string,boolean>={};(permissions||[]).forEach(p=>m[p.key]=defaultRolePermKeys.has(p.key));setCustomPerms(m);}}>Reset to role defaults</button>
       <span className="muted" style={{fontSize:'11px'}}>·</span>
       <button type="button" className="text-button" style={{fontSize:'11px',color:'var(--accent)',cursor:'pointer'}} onClick={()=>{const m:Record<string,boolean>={};(permissions||[]).forEach(p=>m[p.key]=true);setCustomPerms(m);}}>Grant all</button>
       <span className="muted" style={{fontSize:'11px'}}>·</span>
       <button type="button" className="text-button" style={{fontSize:'11px',color:'var(--accent)',cursor:'pointer'}} onClick={()=>{const m:Record<string,boolean>={};(permissions||[]).forEach(p=>m[p.key]=false);setCustomPerms(m);}}>Revoke all</button>
      </div>
      <div className="permissions-grid" style={{maxHeight:'280px',overflowY:'auto',paddingRight:'4px'}}>
       {permissions?.map(p=>{
        const allowed=isPermAllowed(p.key);
        const isOverridden=customPerms[p.key]!==undefined&&customPerms[p.key]!==defaultRolePermKeys.has(p.key);
        return (
         <label className="checkbox-label" key={p.key} style={{background:isOverridden?'rgba(234, 107, 54, 0.05)':undefined,borderRadius:'6px',padding:'6px 8px'}}>
          <input type="checkbox" checked={allowed} onChange={()=>togglePerm(p.key)}/>
          <span>
           <div style={{display:'flex',alignItems:'center',gap:'6px'}}>
            <strong>{p.key}</strong>
            {isOverridden&&<span style={{fontSize:'9px',padding:'1px 5px',borderRadius:'4px',background:allowed?'#10b98120':'#ef444420',color:allowed?'#10b981':'#ef4444',fontWeight:600}}>{allowed?'GRANTED':'REVOKED'}</span>}
           </div>
           <small>{p.description}</small>
          </span>
         </label>
        );
       })}
      </div>
     </div>
    )}
   </div>
  )}

  <p className="muted" style={{marginTop:'12px'}}>New users must change their temporary password when they first sign in. Share access details securely.</p>
  <FormFooter pending={pending} onCancel={onDone} submit={initial?.id?'Save team member':'Create account'}/>
 </form>;
}
function ProfileForm({onDone}:{onDone:()=>void}){
 const {actor,refresh}=useApp(),{mutate,pending}=useMutation();
 const [avatarUrl,setAvatarUrl]=useState<string|null>(actor.avatarUrl||null);
 const [name,setName]=useState(actor.name);
 return <form onSubmit={async e=>{e.preventDefault();try{await mutate('/auth/profile',{avatarUrl,name},'PATCH','Profile updated');refresh();onDone();}catch{}}}><ImageUploadField label="Your profile photo" value={avatarUrl} onChange={setAvatarUrl} name={name} hint="Visible in your sidebar, comments, team directory, and header"/><div className="form-grid"><Field label="Your name"><input value={name} onChange={e=>setName(e.target.value)} required minLength={2}/></Field><Field label="Email"><input value={actor.email} disabled className="opacity-70 cursor-not-allowed"/></Field></div><FormFooter pending={pending} onCancel={onDone} submit="Save profile"/></form>;
}

export function FeedMetricsForm({initial, onDone}: {initial?: any; onDone: () => void}) {
 const {mutate, pending} = useMutation(), {refresh} = useApp();
 const {data: clients} = useResource<any[]>('/clients');
 const [clientId, setClientId] = useState<string>(initial?.clientId || '');
 const {data: contentList, loading: contentLoading} = useResource<any[]>(clientId ? '/content?clientId=' + clientId : '/content');
 const [contentId, setContentId] = useState<string>(initial?.contentId ? String(initial.contentId) : '');
 const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));

 const selectedPost = contentList?.find((c: any) => String(c.id) === contentId);
 const existingMetrics = initial?.initialMetrics || selectedPost?.metrics?.[0] || {};

 const [metrics, setMetrics] = useState<Record<string, number>>({
  reach: existingMetrics.reach || 0,
  impressions: existingMetrics.impressions || 0,
  views: existingMetrics.views || 0,
  likes: existingMetrics.likes || 0,
  comments: existingMetrics.comments || 0,
  shares: existingMetrics.shares || 0,
  saves: existingMetrics.saves || 0,
  followerGrowth: existingMetrics.followerGrowth || 0,
 });

 useEffect(() => {
  if (selectedPost?.metrics?.[0]) {
   const m = selectedPost.metrics[0];
   setMetrics({
    reach: m.reach || 0,
    impressions: m.impressions || 0,
    views: m.views || 0,
    likes: m.likes || 0,
    comments: m.comments || 0,
    shares: m.shares || 0,
    saves: m.saves || 0,
    followerGrowth: m.followerGrowth || 0,
   });
  }
 }, [contentId, selectedPost]);

 const updateMetric = (k: string, val: number) => {
  setMetrics(prev => ({ ...prev, [k]: isNaN(val) ? 0 : val }));
 };

 return (
  <form onSubmit={async (e) => {
   e.preventDefault();
   if (!contentId) return;
   const payload = {
    contentId: Number(contentId),
    date: new Date(date).toISOString(),
    ...metrics
   };
   try {
    await mutate('/reports/metrics', payload, 'POST', 'Performance metrics saved');
    refresh();
    onDone();
   } catch {}
  }}>
   <div className="form-grid">
    <Field label="Client">
     <select value={clientId} onChange={(e) => { setClientId(e.target.value); setContentId(''); }} required>
      <option value="">Choose a client</option>
      {clients?.map((c: any) => (
       <option key={c.id} value={c.id}>{c.name}</option>
      ))}
     </select>
    </Field>
    <Field label="Content story / post">
     <select value={contentId} onChange={(e) => setContentId(e.target.value)} required disabled={!clientId || contentLoading}>
      <option value="">{contentLoading ? 'Loading stories…' : 'Choose a content item'}</option>
      {contentList?.map((c: any) => (
       <option key={c.id} value={c.id}>
        {c.code || code(c.id)} · {c.title} ({c.platform})
       </option>
      ))}
     </select>
    </Field>
    <Field label="Snapshot date" hint="Date these numbers were recorded.">
     <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
    </Field>
   </div>

   <div className="form-section-title" style={{ marginTop: '16px' }}>Performance numbers</div>
   <div className="form-grid three">
    <Field label="Views" hint="Video / Reel views">
     <input type="number" min={0} required value={metrics.views} onChange={(e) => updateMetric('views', Number(e.target.value))} />
    </Field>
    <Field label="Impressions" hint="Total times displayed">
     <input type="number" min={0} required value={metrics.impressions} onChange={(e) => updateMetric('impressions', Number(e.target.value))} />
    </Field>
    <Field label="Reach" hint="Unique accounts reached">
     <input type="number" min={0} required value={metrics.reach} onChange={(e) => updateMetric('reach', Number(e.target.value))} />
    </Field>
    <Field label="Likes">
     <input type="number" min={0} required value={metrics.likes} onChange={(e) => updateMetric('likes', Number(e.target.value))} />
    </Field>
    <Field label="Comments">
     <input type="number" min={0} required value={metrics.comments} onChange={(e) => updateMetric('comments', Number(e.target.value))} />
    </Field>
    <Field label="Shares">
     <input type="number" min={0} required value={metrics.shares} onChange={(e) => updateMetric('shares', Number(e.target.value))} />
    </Field>
    <Field label="Saves / Bookmarks">
     <input type="number" min={0} required value={metrics.saves} onChange={(e) => updateMetric('saves', Number(e.target.value))} />
    </Field>
    <Field label="Follower growth" hint="Net new followers attributed">
     <input type="number" value={metrics.followerGrowth} onChange={(e) => updateMetric('followerGrowth', Number(e.target.value))} />
    </Field>
   </div>

   <FormFooter pending={pending} onCancel={onDone} submit="Save & record metrics" />
  </form>
 );
}

